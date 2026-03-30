import 'dotenv/config';

type JsonObject = Record<string, any>;

const API_BASE_URL = process.env.TEST_API_BASE_URL || `http://127.0.0.1:${process.env.PORT || '5000'}`;

const expect: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const expectStatus = async (response: Response, status: number, context: string) => {
  if (response.status !== status) {
    const body = await response.text();
    throw new Error(`${context}: expected ${status}, got ${response.status} -> ${body}`);
  }
};

const request = async (
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: JsonObject;
  } = {}
) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  return fetch(`${API_BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
};

const createUserFactory = () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return (prefix: string) => ({
    email: `${prefix}.${suffix}@appstalker.test`,
    username: `${prefix}_${suffix.replace(/[^a-z0-9]/gi, '').toLowerCase()}`.slice(0, 28),
    displayName: prefix.replace(/(^\w)|(\-\w)/g, (match) => match.replace('-', ' ').toUpperCase()),
    password: 'P2Pass123!',
  });
};

const getJson = async <T>(response: Response): Promise<T> => {
  return response.json() as Promise<T>;
};

async function main() {
  console.log(`Testing P2 flows against ${API_BASE_URL}`);

  const invalidRegister = await request('/api/auth/register', {
    method: 'POST',
    body: {
      email: 'not-an-email',
      username: 'a',
      password: '123',
      displayName: '',
    },
  });
  await expectStatus(invalidRegister, 400, 'invalid register payload');
  const invalidRegisterPayload = await getJson<{ details?: Array<{ path: string; message: string }> }>(invalidRegister);
  expect(Array.isArray(invalidRegisterPayload.details) && invalidRegisterPayload.details.length > 0, 'Validation errors should include details');

  const makeUser = createUserFactory();
  const owner = makeUser('p2-owner');
  const viewer = makeUser('p2-viewer');
  const candidate = makeUser('p2-candidate');

  const register = async (user: ReturnType<typeof makeUser>) => {
    const response = await request('/api/auth/register', {
      method: 'POST',
      body: user,
    });
    await expectStatus(response, 201, `register ${user.username}`);
    return getJson<{ token: string; user: { id: string; username: string } }>(response);
  };

  const ownerAuth = await register(owner);
  const viewerAuth = await register(viewer);
  const candidateAuth = await register(candidate);

  const invalidLink = await request('/api/profile/links', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      platform: 'website',
      url: 'notaurl',
    },
  });
  await expectStatus(invalidLink, 400, 'invalid profile link');

  const createLink = await request('/api/profile/links', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      platform: 'website',
      url: 'https://example.com/owner',
      label: 'Owner Site',
      sortOrder: 1,
    },
  });
  await expectStatus(createLink, 201, 'create profile link');
  const createdLink = await getJson<{ link: { id: string; url: string; label: string } }>(createLink);

  const updateLink = await request(`/api/profile/links/${createdLink.link.id}`, {
    method: 'PUT',
    token: ownerAuth.token,
    body: {
      label: 'Updated Owner Site',
    },
  });
  await expectStatus(updateLink, 200, 'partial profile link update');
  const updatedLink = await getJson<{ link: { url: string; label: string } }>(updateLink);
  expect(updatedLink.link.url === 'https://example.com/owner', 'Partial link update should preserve url');
  expect(updatedLink.link.label === 'Updated Owner Site', 'Partial link update should apply new label');

  const invalidSync = await request('/api/apps/sync', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      apps: [{ packageName: '', appName: 'Broken', platform: 'android' }],
    },
  });
  await expectStatus(invalidSync, 400, 'invalid app sync payload');

  const syncOwnerApps = await request('/api/apps/sync', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      apps: [
        {
          packageName: 'com.appstalker.p2.shared',
          appName: 'Shared App',
          appIcon: null,
          platform: 'android',
        },
        {
          packageName: 'com.appstalker.p2.owner.only',
          appName: 'Owner Only App',
          appIcon: null,
          platform: 'ios',
        },
      ],
    },
  });
  await expectStatus(syncOwnerApps, 200, 'sync owner apps');

  const syncViewerApps = await request('/api/apps/sync', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      apps: [
        {
          packageName: 'com.appstalker.p2.shared',
          appName: 'Shared App',
          appIcon: null,
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(syncViewerApps, 200, 'sync viewer apps');

  const syncCandidateApps = await request('/api/apps/sync', {
    method: 'POST',
    token: candidateAuth.token,
    body: {
      apps: [
        {
          packageName: 'com.appstalker.p2.candidate',
          appName: 'Candidate App',
          appIcon: null,
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(syncCandidateApps, 200, 'sync candidate apps');

  const ownerAppsResponse = await request('/api/apps/me', {
    token: ownerAuth.token,
  });
  await expectStatus(ownerAppsResponse, 200, 'get owner apps');
  const ownerApps = await getJson<{ apps: Array<{ id: string; packageName: string }> }>(ownerAppsResponse);
  const ownerVisibleApp = ownerApps.apps.find((app) => app.packageName === 'com.appstalker.p2.shared');
  const ownerIosApp = ownerApps.apps.find((app) => app.packageName === 'com.appstalker.p2.owner.only');
  expect(ownerVisibleApp?.id, 'Owner shared app should exist');
  expect(ownerIosApp?.id, 'Owner ios app should exist');

  const invalidBulkVisibility = await request('/api/apps/visibility/bulk', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      updates: [],
    },
  });
  await expectStatus(invalidBulkVisibility, 400, 'invalid bulk visibility payload');

  const setOwnerVisibility = await request('/api/apps/visibility/bulk', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      updates: [
        { packageName: 'com.appstalker.p2.shared', isVisible: true },
        { packageName: 'com.appstalker.p2.owner.only', isVisible: true },
      ],
    },
  });
  await expectStatus(setOwnerVisibility, 200, 'set owner visibility');

  const setViewerVisibility = await request('/api/apps/visibility/bulk', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      updates: [{ packageName: 'com.appstalker.p2.shared', isVisible: true }],
    },
  });
  await expectStatus(setViewerVisibility, 200, 'set viewer visibility');

  const setCandidateVisibility = await request('/api/apps/visibility/bulk', {
    method: 'POST',
    token: candidateAuth.token,
    body: {
      updates: [{ packageName: 'com.appstalker.p2.candidate', isVisible: true }],
    },
  });
  await expectStatus(setCandidateVisibility, 200, 'set candidate visibility');

  const followOwner = await request(`/api/social/follow/${ownerAuth.user.id}`, {
    method: 'POST',
    token: viewerAuth.token,
  });
  await expectStatus(followOwner, 200, 'viewer follows owner');

  const followSelf = await request(`/api/social/follow/${viewerAuth.user.id}`, {
    method: 'POST',
    token: viewerAuth.token,
  });
  await expectStatus(followSelf, 400, 'cannot follow self');

  const feedResponse = await request('/api/social/feed/following?suggestions=4', {
    token: viewerAuth.token,
  });
  await expectStatus(feedResponse, 200, 'get following feed');
  const feedPayload = await getJson<{
    following: Array<{ id: string; apps: Array<{ packageName: string }> }>;
    suggestions: Array<{ id: string }>;
  }>(feedResponse);
  expect(feedPayload.following.some((row) => row.id === ownerAuth.user.id), 'Following feed should include followed owner');
  const ownerFeedRow = feedPayload.following.find((row) => row.id === ownerAuth.user.id);
  expect(ownerFeedRow?.apps.some((app) => app.packageName === 'com.appstalker.p2.shared'), 'Following feed should include app previews');
  expect(!feedPayload.suggestions.some((row) => row.id === ownerAuth.user.id), 'Suggestions should exclude already followed users');

  const personalizedDiscover = await request('/api/social/discover/personalized?limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(personalizedDiscover, 200, 'personalized discover');
  const personalizedPayload = await getJson<{ users: Array<{ id: string }>; fallback: boolean }>(personalizedDiscover);
  expect(!personalizedPayload.users.some((row) => row.id === viewerAuth.user.id), 'Discover should exclude self');
  expect(!personalizedPayload.users.some((row) => row.id === ownerAuth.user.id), 'Discover should exclude followed users');

  const createCollectionResponse = await request('/api/collections', {
    method: 'POST',
    token: ownerAuth.token,
    body: {
      title: 'P2 starter collection',
      description: 'Original description',
      isPublic: true,
      apps: [
        {
          packageName: 'com.appstalker.p2.shared',
          appName: 'Shared App',
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(createCollectionResponse, 200, 'create collection');
  const createdCollection = await getJson<{ collection: { id: string } }>(createCollectionResponse);

  const partialUpdateCollection = await request(`/api/collections/${createdCollection.collection.id}`, {
    method: 'PUT',
    token: ownerAuth.token,
    body: {
      title: 'P2 renamed collection',
    },
  });
  await expectStatus(partialUpdateCollection, 200, 'partial update collection');

  const collectionResponse = await request(`/api/collections/${createdCollection.collection.id}`, {
    token: ownerAuth.token,
  });
  await expectStatus(collectionResponse, 200, 'load updated collection');
  const collectionPayload = await getJson<{ collection: { title: string; description: string | null } }>(collectionResponse);
  expect(collectionPayload.collection.title === 'P2 renamed collection', 'Collection title should update');
  expect(collectionPayload.collection.description === 'Original description', 'Collection description should be preserved on partial update');

  const invalidComment = await request('/api/apps/catalog/com.appstalker.p2.shared/comments', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      message: 'x',
    },
  });
  await expectStatus(invalidComment, 400, 'invalid short comment');

  const createComment = await request('/api/apps/catalog/com.appstalker.p2.shared/comments', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      message: 'P2 comment works',
    },
  });
  await expectStatus(createComment, 201, 'create valid comment');
  const commentPayload = await getJson<{ comment: { id: string } }>(createComment);

  const likeComment = await request(`/api/apps/catalog/com.appstalker.p2.shared/comments/${commentPayload.comment.id}/like`, {
    method: 'POST',
    token: ownerAuth.token,
  });
  await expectStatus(likeComment, 200, 'like comment');

  const searchAppsResponse = await request('/api/apps/search?q=shared&limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(searchAppsResponse, 200, 'search apps');
  const searchAppsPayload = await getJson<{ apps: Array<{ packageName: string }> }>(searchAppsResponse);
  expect(searchAppsPayload.apps.some((app) => app.packageName === 'com.appstalker.p2.shared'), 'Global app search should return visible shared app');

  console.log('P2 smoke tests passed');
}

main().catch((error) => {
  console.error('P2 smoke tests failed');
  console.error(error);
  process.exit(1);
});
