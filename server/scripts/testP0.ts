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
    password: 'P0Pass123!',
  });
};

const getJson = async <T>(response: Response): Promise<T> => {
  return response.json() as Promise<T>;
};

async function main() {
  console.log(`Testing P0 flows against ${API_BASE_URL}`);

  const healthResponse = await request('/api/health');
  await expectStatus(healthResponse, 200, 'health');
  const health = await getJson<{ status: string }>(healthResponse);
  expect(health.status === 'ok', 'Health endpoint did not return ok');

  const makeUser = createUserFactory();
  const privateOwner = makeUser('private-owner');
  const requester = makeUser('requester');
  const appOwner = makeUser('app-owner');
  const appFollower = makeUser('app-follower');

  const register = async (user: ReturnType<typeof makeUser>) => {
    const response = await request('/api/auth/register', {
      method: 'POST',
      body: user,
    });
    await expectStatus(response, 201, `register ${user.username}`);
    return getJson<{ token: string; user: { id: string; username: string } }>(response);
  };

  const privateOwnerAuth = await register(privateOwner);
  const requesterAuth = await register(requester);
  const appOwnerAuth = await register(appOwner);
  const appFollowerAuth = await register(appFollower);

  const makePrivate = await request('/api/profile/me', {
    method: 'PUT',
    token: privateOwnerAuth.token,
    body: {
      isPrivate: true,
      bio: 'private test account',
    },
  });
  await expectStatus(makePrivate, 200, 'set private profile');

  const requestFollow = await request(`/api/social/follow/${privateOwnerAuth.user.id}`, {
    method: 'POST',
    token: requesterAuth.token,
  });
  await expectStatus(requestFollow, 202, 'send private follow request');
  const followRequestPayload = await getJson<{ requestPending: boolean }>(requestFollow);
  expect(followRequestPayload.requestPending === true, 'Private follow should create a pending request');

  const requesterViewPending = await request(`/api/profile/${privateOwner.username}`, {
    token: requesterAuth.token,
  });
  await expectStatus(requesterViewPending, 200, 'requester private profile shell');
  const requesterPendingProfile = await getJson<any>(requesterViewPending);
  expect(requesterPendingProfile.profile.isFollowRequested === true, 'Profile should indicate pending follow request');
  expect(Array.isArray(requesterPendingProfile.apps) && requesterPendingProfile.apps.length === 0, 'Private profile should not expose apps before approval');

  const ownerNotifications = await request('/api/notifications', {
    token: privateOwnerAuth.token,
  });
  await expectStatus(ownerNotifications, 200, 'owner notifications after follow request');
  const ownerNotificationsPayload = await getJson<{ notifications: Array<any> }>(ownerNotifications);
  const followRequestNotification = ownerNotificationsPayload.notifications.find((notification) => notification.type === 'follow_request');
  expect(followRequestNotification, 'Follow request notification not found');
  const followRequestMetadata = JSON.parse(followRequestNotification.metadata || '{}');
  expect(followRequestMetadata.requestId, 'Follow request notification missing requestId metadata');

  const approveFollow = await request(`/api/social/friend-request/${followRequestMetadata.requestId}`, {
    method: 'PUT',
    token: privateOwnerAuth.token,
    body: {
      status: 'accepted',
    },
  });
  await expectStatus(approveFollow, 200, 'approve follow request');

  const requesterViewApproved = await request(`/api/profile/${privateOwner.username}`, {
    token: requesterAuth.token,
  });
  await expectStatus(requesterViewApproved, 200, 'requester private profile after approval');
  const requesterApprovedProfile = await getJson<any>(requesterViewApproved);
  expect(requesterApprovedProfile.profile.isFollowing === true, 'Approved follow should produce isFollowing=true');
  expect(!requesterApprovedProfile.profile.isFollowRequested, 'Approved follow should clear pending request state');

  const unfollowApproved = await request(`/api/social/follow/${privateOwnerAuth.user.id}`, {
    method: 'DELETE',
    token: requesterAuth.token,
  });
  await expectStatus(unfollowApproved, 200, 'unfollow private owner');

  const requestFollowAgain = await request(`/api/social/follow/${privateOwnerAuth.user.id}`, {
    method: 'POST',
    token: requesterAuth.token,
  });
  await expectStatus(requestFollowAgain, 202, 'send second private follow request');

  const cancelPending = await request(`/api/social/follow/${privateOwnerAuth.user.id}`, {
    method: 'DELETE',
    token: requesterAuth.token,
  });
  await expectStatus(cancelPending, 200, 'cancel pending follow request');

  const ownerPendingRequests = await request('/api/social/friend-requests', {
    token: privateOwnerAuth.token,
  });
  await expectStatus(ownerPendingRequests, 200, 'load pending requests');
  const pendingRequestsPayload = await getJson<{ requests: Array<any> }>(ownerPendingRequests);
  expect(
    !pendingRequestsPayload.requests.some((row) => row.sender.username === requester.username && row.requestType === 'follow'),
    'Cancelled follow request should not remain pending'
  );

  const publicFollow = await request(`/api/social/follow/${appOwnerAuth.user.id}`, {
    method: 'POST',
    token: appFollowerAuth.token,
  });
  await expectStatus(publicFollow, 200, 'follow public owner');

  const syncApps = await request('/api/apps/sync', {
    method: 'POST',
    token: appOwnerAuth.token,
    body: {
      apps: [
        {
          packageName: 'com.appstalker.p0.notes',
          appName: 'P0 Notes',
          appIcon: null,
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(syncApps, 200, 'sync test apps');

  const myAppsResponse = await request('/api/apps/me', {
    token: appOwnerAuth.token,
  });
  await expectStatus(myAppsResponse, 200, 'load synced apps');
  const myApps = await getJson<{ apps: Array<any> }>(myAppsResponse);
  const testApp = myApps.apps.find((app) => app.packageName === 'com.appstalker.p0.notes');
  expect(testApp?.id, 'Synced app not found in apps/me');
  expect(testApp.isVisible === false, 'Synced app should start hidden');

  const singleVisibility = await request(`/api/apps/${testApp.id}/visibility`, {
    method: 'PUT',
    token: appOwnerAuth.token,
    body: {
      isVisible: true,
    },
  });
  await expectStatus(singleVisibility, 200, 'single visibility update');

  const followerNotificationsResponse = await request('/api/notifications', {
    token: appFollowerAuth.token,
  });
  await expectStatus(followerNotificationsResponse, 200, 'follower notifications after visibility change');
  const followerNotificationsPayload = await getJson<{ notifications: Array<any> }>(followerNotificationsResponse);
  const appNotification = followerNotificationsPayload.notifications.find((notification) => notification.type === 'new_app');
  expect(appNotification, 'Single visibility change should create new_app notification');
  const appNotificationMetadata = JSON.parse(appNotification.metadata || '{}');
  expect(
    appNotificationMetadata.packageName === 'com.appstalker.p0.notes',
    'new_app notification metadata should contain packageName'
  );

  const commentViaBody = await request('/api/apps/catalog/com.appstalker.p0.notes/comments', {
    method: 'POST',
    token: appFollowerAuth.token,
    body: {
      body: 'body payload still works',
    },
  });
  await expectStatus(commentViaBody, 201, 'comment via body');

  const commentViaMessage = await request('/api/apps/catalog/com.appstalker.p0.notes/comments', {
    method: 'POST',
    token: appOwnerAuth.token,
    body: {
      message: 'message payload works',
    },
  });
  await expectStatus(commentViaMessage, 201, 'comment via message');

  const createPrivateCollection = await request('/api/collections', {
    method: 'POST',
    token: privateOwnerAuth.token,
    body: {
      title: 'Private stack',
      description: 'P0 private collection test',
      isPublic: false,
      apps: [
        {
          packageName: 'com.appstalker.collection.private',
          appName: 'Private Collection App',
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(createPrivateCollection, 200, 'create private collection');
  const privateCollection = await getJson<{ collection: { id: string } }>(createPrivateCollection);

  const ownerCollectionResponse = await request(`/api/collections/${privateCollection.collection.id}`, {
    token: privateOwnerAuth.token,
  });
  await expectStatus(ownerCollectionResponse, 200, 'owner loads private collection');

  const outsiderCollectionResponse = await request(`/api/collections/${privateCollection.collection.id}`, {
    token: requesterAuth.token,
  });
  await expectStatus(outsiderCollectionResponse, 403, 'non-owner blocked from private collection');

  const anonymousCollectionResponse = await fetch(`${API_BASE_URL}/api/collections/${privateCollection.collection.id}`);
  await expectStatus(anonymousCollectionResponse, 403, 'anonymous blocked from private collection');

  const createDeleteCollectionOne = await request('/api/collections', {
    method: 'POST',
    token: privateOwnerAuth.token,
    body: {
      title: 'Delete scope one',
      isPublic: true,
      apps: [
        {
          packageName: 'com.appstalker.collection.one',
          appName: 'Scoped App One',
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(createDeleteCollectionOne, 200, 'create collection one');
  const collectionOne = await getJson<{ collection: { id: string } }>(createDeleteCollectionOne);
  const collectionOneResponse = await request(`/api/collections/${collectionOne.collection.id}`, {
    token: privateOwnerAuth.token,
  });
  await expectStatus(collectionOneResponse, 200, 'load collection one');
  const collectionOnePayload = await getJson<{ collection: { apps: Array<{ id: string }> } }>(collectionOneResponse);
  const collectionOneAppId = collectionOnePayload.collection.apps[0]?.id;
  expect(collectionOneAppId, 'Collection one app id missing');

  const createDeleteCollectionTwo = await request('/api/collections', {
    method: 'POST',
    token: privateOwnerAuth.token,
    body: {
      title: 'Delete scope two',
      isPublic: true,
      apps: [
        {
          packageName: 'com.appstalker.collection.two',
          appName: 'Scoped App Two',
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(createDeleteCollectionTwo, 200, 'create collection two');
  const collectionTwo = await getJson<{ collection: { id: string } }>(createDeleteCollectionTwo);

  const wrongDelete = await request(`/api/collections/${collectionTwo.collection.id}/apps/${collectionOneAppId}`, {
    method: 'DELETE',
    token: privateOwnerAuth.token,
  });
  await expectStatus(wrongDelete, 404, 'delete should be scoped to collection');

  const correctDelete = await request(`/api/collections/${collectionOne.collection.id}/apps/${collectionOneAppId}`, {
    method: 'DELETE',
    token: privateOwnerAuth.token,
  });
  await expectStatus(correctDelete, 200, 'correct collection app delete');

  console.log('P0 smoke tests passed');
}

main().catch((error) => {
  console.error('P0 smoke tests failed');
  console.error(error);
  process.exit(1);
});
