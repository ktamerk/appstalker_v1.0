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

const getJson = async <T>(response: Response): Promise<T> => {
  return response.json() as Promise<T>;
};

const createUserFactory = () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return (prefix: string) => ({
    email: `${prefix}.${suffix}@appstalker.test`,
    username: `${prefix}_${suffix.replace(/[^a-z0-9]/gi, '').toLowerCase()}`.slice(0, 28),
    displayName: prefix.replace(/(^\w)|(\-\w)/g, (match) => match.replace('-', ' ').toUpperCase()),
    password: 'FullPass123!',
  });
};

const parseMetadata = (value?: string | null) => {
  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

async function main() {
  console.log(`Testing full flows against ${API_BASE_URL}`);

  const healthResponse = await request('/api/health');
  await expectStatus(healthResponse, 200, 'health');

  const makeUser = createUserFactory();
  const viewer = makeUser('viewer');
  const publicOwner = makeUser('public-owner');
  const privateOwner = makeUser('private-owner');
  const support = makeUser('support');
  const outsider = makeUser('outsider');

  const register = async (user: ReturnType<typeof makeUser>) => {
    const response = await request('/api/auth/register', {
      method: 'POST',
      body: user,
    });
    await expectStatus(response, 201, `register ${user.username}`);
    return getJson<{ token: string; user: { id: string; username: string } }>(response);
  };

  const login = async (email: string, password: string) => {
    const response = await request('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    await expectStatus(response, 200, `login ${email}`);
    return getJson<{ token: string; user: { id: string; username: string } }>(response);
  };

  const viewerAuth = await register(viewer);
  const publicOwnerAuth = await register(publicOwner);
  const privateOwnerAuth = await register(privateOwner);
  const supportAuth = await register(support);
  const outsiderAuth = await register(outsider);
  const viewerLogin = await login(viewer.email, viewer.password);
  expect(viewerLogin.user.id === viewerAuth.user.id, 'Login should resolve the same viewer account');

  const updateViewerProfile = await request('/api/profile/me', {
    method: 'PUT',
    token: viewerAuth.token,
    body: {
      displayName: 'Viewer Prime',
      bio: 'Testing the complete flow',
      showApps: true,
    },
  });
  await expectStatus(updateViewerProfile, 200, 'update viewer profile');

  const uploadViewerAvatar = await request('/api/profile/upload-avatar', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      avatar: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgD2kRXcAAAAASUVORK5CYII=',
    },
  });
  await expectStatus(uploadViewerAvatar, 200, 'upload viewer avatar');

  const createViewerLink = await request('/api/profile/links', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      platform: 'website',
      url: 'https://example.com/viewer',
      label: 'Viewer Site',
      sortOrder: 1,
    },
  });
  await expectStatus(createViewerLink, 201, 'create viewer link');
  const createdLink = await getJson<{ link: { id: string } }>(createViewerLink);

  const updateViewerLink = await request(`/api/profile/links/${createdLink.link.id}`, {
    method: 'PUT',
    token: viewerAuth.token,
    body: {
      label: 'Viewer Site Updated',
    },
  });
  await expectStatus(updateViewerLink, 200, 'update viewer link');

  const viewerLinks = await request('/api/profile/links', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerLinks, 200, 'get viewer links');
  const viewerLinksPayload = await getJson<{ links: Array<{ label: string }> }>(viewerLinks);
  expect(viewerLinksPayload.links.some((link) => link.label === 'Viewer Site Updated'), 'Updated profile link should be returned');

  const deleteViewerLink = await request(`/api/profile/links/${createdLink.link.id}`, {
    method: 'DELETE',
    token: viewerAuth.token,
  });
  await expectStatus(deleteViewerLink, 200, 'delete viewer link');

  const viewerProfileResponse = await request('/api/profile/me', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerProfileResponse, 200, 'get viewer profile');
  const viewerProfilePayload = await getJson<any>(viewerProfileResponse);
  expect(viewerProfilePayload.profile.displayName === 'Viewer Prime', 'Profile update should persist display name');
  expect(typeof viewerProfilePayload.profile.avatarUrl === 'string', 'Avatar upload should persist avatarUrl');

  const searchProfiles = await request(`/api/profile/search/${publicOwner.username.slice(0, 6)}`, {
    token: viewerAuth.token,
  });
  await expectStatus(searchProfiles, 200, 'search profiles');
  const searchProfilesPayload = await getJson<{ users: Array<{ username: string }> }>(searchProfiles);
  expect(searchProfilesPayload.users.some((user) => user.username === publicOwner.username), 'Profile search should find the public owner');

  const syncApps = async (token: string, apps: Array<{ packageName: string; appName: string; appIcon: string | null; platform: string }>) => {
    const response = await request('/api/apps/sync', {
      method: 'POST',
      token,
      body: { apps },
    });
    await expectStatus(response, 200, 'sync apps');
    return getJson<{ apps: Array<any> }>(response);
  };

  const selectApps = async (
    token: string,
    apps: Array<{ packageName: string; appName: string; appIcon?: string | null; platform: string; isVisible?: boolean }>
  ) => {
    const response = await request('/api/apps/selection', {
      method: 'POST',
      token,
      body: { apps },
    });
    await expectStatus(response, 200, 'select apps');
    return getJson<{ apps: Array<any> }>(response);
  };

  const featuredCatalogResponse = await request('/api/apps/catalog/featured?limit=6', {
    token: viewerAuth.token,
  });
  await expectStatus(featuredCatalogResponse, 200, 'featured catalog');
  const featuredCatalogPayload = await getJson<{ groups: Array<{ key: string; apps: Array<{ packageName: string }> }> }>(
    featuredCatalogResponse
  );
  expect(featuredCatalogPayload.groups.length >= 3, 'Featured catalog should expose multiple groups');
  expect(
    featuredCatalogPayload.groups.some((group) => group.apps.some((app) => app.packageName === 'notion.id')),
    'Featured catalog should include curated apps'
  );

  const catalogSearchResponse = await request('/api/apps/catalog/search?q=notion&limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(catalogSearchResponse, 200, 'catalog search');
  const catalogSearchPayload = await getJson<{ apps: Array<{ packageName: string; isSelected: boolean }> }>(
    catalogSearchResponse
  );
  expect(catalogSearchPayload.apps.some((app) => app.packageName === 'notion.id'), 'Catalog search should return Notion');

  await selectApps(viewerAuth.token, [
    {
      packageName: 'notion.id',
      appName: 'Notion',
      appIcon: null,
      platform: 'ios',
      isVisible: false,
    },
  ]);

  await syncApps(viewerAuth.token, [
    { packageName: 'com.full.shared', appName: 'Shared Notes', appIcon: null, platform: 'android' },
    { packageName: 'com.full.viewer.only', appName: 'Viewer Pad', appIcon: null, platform: 'android' },
    { packageName: 'com.full.trending', appName: 'Trending App', appIcon: null, platform: 'android' },
  ]);

  await syncApps(viewerAuth.token, [
    { packageName: 'com.full.shared', appName: 'Shared Notes', appIcon: null, platform: 'android' },
    { packageName: 'com.full.viewer.only', appName: 'Viewer Pad Pro', appIcon: null, platform: 'android' },
    { packageName: 'com.full.trending', appName: 'Trending App', appIcon: null, platform: 'android' },
  ]);

  await syncApps(publicOwnerAuth.token, [
    { packageName: 'com.full.shared', appName: 'Shared Notes', appIcon: null, platform: 'android' },
    { packageName: 'com.full.public.reco', appName: 'Public Reco', appIcon: null, platform: 'android' },
    { packageName: 'com.full.public.later', appName: 'Later Reveal', appIcon: null, platform: 'android' },
    { packageName: 'com.full.trending', appName: 'Trending App', appIcon: null, platform: 'android' },
  ]);

  await syncApps(privateOwnerAuth.token, [
    { packageName: 'com.full.shared', appName: 'Shared Notes', appIcon: null, platform: 'android' },
    { packageName: 'com.full.private.reco', appName: 'Private Reco', appIcon: null, platform: 'android' },
  ]);

  await syncApps(supportAuth.token, [
    { packageName: 'com.full.shared', appName: 'Shared Notes', appIcon: null, platform: 'android' },
    { packageName: 'com.full.support.tool', appName: 'Support Tool', appIcon: null, platform: 'android' },
  ]);

  await syncApps(outsiderAuth.token, [
    { packageName: 'com.full.trending', appName: 'Trending App', appIcon: null, platform: 'android' },
  ]);

  const viewerAppsResponse = await request('/api/apps/me', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerAppsResponse, 200, 'get viewer apps');
  const viewerAppsPayload = await getJson<{ apps: Array<{ packageName: string; appName: string; isVisible: boolean }> }>(
    viewerAppsResponse
  );
  expect(
    viewerAppsPayload.apps.some((app) => app.packageName === 'com.full.viewer.only' && app.appName === 'Viewer Pad Pro'),
    'App sync should refresh existing app metadata'
  );
  expect(
    viewerAppsPayload.apps.some((app) => app.packageName === 'notion.id' && app.isVisible === false),
    'Selected catalog apps should stay stored when later sync payloads omit them'
  );

  const catalogSearchAfterSelection = await request('/api/apps/catalog/search?q=notion&limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(catalogSearchAfterSelection, 200, 'catalog search after selection');
  const catalogSearchAfterSelectionPayload = await getJson<{
    apps: Array<{ packageName: string; isSelected: boolean; isVisible: boolean }>;
  }>(catalogSearchAfterSelection);
  expect(
    catalogSearchAfterSelectionPayload.apps.some(
      (app) => app.packageName === 'notion.id' && app.isSelected === true && app.isVisible === false
    ),
    'Catalog results should reflect selection state for the signed-in user'
  );

  const setPrivateProfile = await request('/api/profile/me', {
    method: 'PUT',
    token: privateOwnerAuth.token,
    body: {
      isPrivate: true,
      bio: 'Private owner for privacy tests',
    },
  });
  await expectStatus(setPrivateProfile, 200, 'set private profile');

  const setVisibility = async (token: string, updates: Array<{ packageName: string; isVisible: boolean }>) => {
    const response = await request('/api/apps/visibility/bulk', {
      method: 'POST',
      token,
      body: { updates },
    });
    await expectStatus(response, 200, 'bulk visibility update');
  };

  await setVisibility(viewerAuth.token, [
    { packageName: 'com.full.shared', isVisible: true },
    { packageName: 'com.full.viewer.only', isVisible: true },
    { packageName: 'com.full.trending', isVisible: true },
  ]);
  await setVisibility(publicOwnerAuth.token, [
    { packageName: 'com.full.shared', isVisible: true },
    { packageName: 'com.full.public.reco', isVisible: true },
    { packageName: 'com.full.trending', isVisible: true },
  ]);
  await setVisibility(privateOwnerAuth.token, [
    { packageName: 'com.full.shared', isVisible: true },
    { packageName: 'com.full.private.reco', isVisible: true },
  ]);
  await setVisibility(supportAuth.token, [
    { packageName: 'com.full.shared', isVisible: true },
    { packageName: 'com.full.support.tool', isVisible: true },
  ]);
  await setVisibility(outsiderAuth.token, [
    { packageName: 'com.full.trending', isVisible: true },
  ]);

  const similarBeforePrivateFollow = await request('/api/social/similar', {
    token: viewerAuth.token,
  });
  await expectStatus(similarBeforePrivateFollow, 200, 'similar before private follow');
  const similarBeforePayload = await getJson<{ users: Array<{ user: { username: string } }> }>(similarBeforePrivateFollow);
  expect(!similarBeforePayload.users.some((row) => row.user.username === privateOwner.username), 'Private profiles should not leak into similar results before follow approval');

  const discoverBeforePrivateFollow = await request('/api/social/discover/personalized?limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(discoverBeforePrivateFollow, 200, 'personalized discover before private follow');
  const discoverPayload = await getJson<{ users: Array<{ username: string }> }>(discoverBeforePrivateFollow);
  expect(!discoverPayload.users.some((row) => row.username === privateOwner.username), 'Private profiles should not leak into discover before follow approval');

  const searchUsersByShared = await fetch(`${API_BASE_URL}/api/apps/search/com.full.shared/users?limit=100`);
  await expectStatus(searchUsersByShared, 200, 'search users by app');
  const sharedUsersPayload = await getJson<{ users: Array<{ username: string }> }>(searchUsersByShared);
  expect(sharedUsersPayload.users.some((user) => user.username === publicOwner.username), 'Public shared-app users should be discoverable');
  expect(!sharedUsersPayload.users.some((user) => user.username === privateOwner.username), 'Private shared-app users should not be discoverable before follow approval');

  const searchAppsBeforePrivateFollow = await request('/api/apps/search?q=private&limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(searchAppsBeforePrivateFollow, 200, 'search apps before private follow');
  const searchAppsBeforePayload = await getJson<{ apps: Array<{ packageName: string }> }>(searchAppsBeforePrivateFollow);
  expect(!searchAppsBeforePayload.apps.some((app) => app.packageName === 'com.full.private.reco'), 'Private apps should not leak into app search before follow approval');

  const recommendedBeforePrivateFollow = await request('/api/apps/recommended', {
    token: viewerAuth.token,
  });
  await expectStatus(recommendedBeforePrivateFollow, 200, 'recommended before private follow');
  const recommendedBeforePayload = await getJson<{ apps: Array<{ packageName: string }> }>(recommendedBeforePrivateFollow);
  expect(recommendedBeforePayload.apps.some((app) => app.packageName === 'com.full.public.reco'), 'Public recommendation app should be suggested');
  expect(!recommendedBeforePayload.apps.some((app) => app.packageName === 'com.full.private.reco'), 'Private recommendation app should not be suggested before follow approval');

  const trendingResponse = await request('/api/apps/trending?limit=100');
  await expectStatus(trendingResponse, 200, 'trending apps');
  const trendingPayload = await getJson<{ apps: Array<{ packageName: string }> }>(trendingResponse);
  expect(trendingPayload.apps.some((app) => app.packageName === 'com.full.trending'), 'Trending app should appear after three public installs');
  expect(!trendingPayload.apps.some((app) => app.packageName === 'com.full.private.reco'), 'Private-only app should not appear in trending');

  const publicOwnerProfileResponse = await request(`/api/profile/${publicOwner.username}`, {
    token: viewerAuth.token,
  });
  await expectStatus(publicOwnerProfileResponse, 200, 'load public owner profile');
  const publicOwnerProfilePayload = await getJson<any>(publicOwnerProfileResponse);
  const publicOwnerProfileId = publicOwnerProfilePayload.profile.id;
  expect(publicOwnerProfileId, 'Public owner profile id should exist');

  const likePublicOwner = await request(`/api/social/like/${publicOwnerProfileId}`, {
    method: 'POST',
    token: viewerAuth.token,
  });
  await expectStatus(likePublicOwner, 200, 'like profile');

  const likedProfilesAfterLike = await request('/api/profile/liked', {
    token: viewerAuth.token,
  });
  await expectStatus(likedProfilesAfterLike, 200, 'liked profiles after like');
  const likedProfilesAfterLikePayload = await getJson<{ profiles: Array<{ username: string }> }>(likedProfilesAfterLike);
  expect(likedProfilesAfterLikePayload.profiles.some((profile) => profile.username === publicOwner.username), 'Liked profiles should include liked user');

  const unlikePublicOwner = await request(`/api/social/like/${publicOwnerProfileId}`, {
    method: 'DELETE',
    token: viewerAuth.token,
  });
  await expectStatus(unlikePublicOwner, 200, 'unlike profile');

  const followPublicOwner = await request(`/api/social/follow/${publicOwnerAuth.user.id}`, {
    method: 'POST',
    token: viewerAuth.token,
  });
  await expectStatus(followPublicOwner, 200, 'follow public owner');

  const viewerFollowingResponse = await request('/api/social/following', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerFollowingResponse, 200, 'viewer following');
  const viewerFollowingPayload = await getJson<{ following: Array<{ username: string }> }>(viewerFollowingResponse);
  expect(viewerFollowingPayload.following.some((user) => user.username === publicOwner.username), 'Viewer following list should include public owner');

  const publicOwnerFollowersResponse = await request(`/api/social/followers?username=${publicOwner.username}`, {
    token: viewerAuth.token,
  });
  await expectStatus(publicOwnerFollowersResponse, 200, 'public owner followers');
  const publicOwnerFollowersPayload = await getJson<{ followers: Array<{ username: string }> }>(publicOwnerFollowersResponse);
  expect(publicOwnerFollowersPayload.followers.some((user) => user.username === viewer.username), 'Public owner followers should include viewer');

  const friendRequestResponse = await request(`/api/social/friend-request/${viewerAuth.user.id}`, {
    method: 'POST',
    token: publicOwnerAuth.token,
  });
  await expectStatus(friendRequestResponse, 200, 'send friend request');

  const viewerNotificationsAfterFriendRequest = await request('/api/notifications', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerNotificationsAfterFriendRequest, 200, 'viewer notifications after friend request');
  const viewerNotificationsPayload = await getJson<{ notifications: Array<any> }>(viewerNotificationsAfterFriendRequest);
  const friendRequestNotification = viewerNotificationsPayload.notifications.find((notification) => notification.type === 'friend_request');
  expect(friendRequestNotification, 'Friend request notification should exist');
  const friendRequestMetadata = parseMetadata(friendRequestNotification.metadata);
  expect(friendRequestMetadata?.requestId, 'Friend request notification should expose requestId');

  const acceptFriendRequest = await request(`/api/social/friend-request/${friendRequestMetadata.requestId}`, {
    method: 'PUT',
    token: viewerAuth.token,
    body: { status: 'accepted' },
  });
  await expectStatus(acceptFriendRequest, 200, 'accept friend request');

  const publicOwnerFollowingAfterFriendRequest = await request(`/api/social/following?username=${publicOwner.username}`, {
    token: viewerAuth.token,
  });
  await expectStatus(publicOwnerFollowingAfterFriendRequest, 200, 'public owner following after friend request');
  const publicOwnerFollowingPayload = await getJson<{ following: Array<{ username: string }> }>(publicOwnerFollowingAfterFriendRequest);
  expect(publicOwnerFollowingPayload.following.some((user) => user.username === viewer.username), 'Accepted friend request should create reverse follow');

  const privateProfileShell = await request(`/api/profile/${privateOwner.username}`, {
    token: viewerAuth.token,
  });
  await expectStatus(privateProfileShell, 200, 'private profile shell');
  const privateProfileShellPayload = await getJson<any>(privateProfileShell);
  expect(Array.isArray(privateProfileShellPayload.apps) && privateProfileShellPayload.apps.length === 0, 'Private profile should not expose apps before approval');

  const followPrivateOwner = await request(`/api/social/follow/${privateOwnerAuth.user.id}`, {
    method: 'POST',
    token: viewerAuth.token,
  });
  await expectStatus(followPrivateOwner, 202, 'follow private owner');

  const privateOwnerNotifications = await request('/api/notifications', {
    token: privateOwnerAuth.token,
  });
  await expectStatus(privateOwnerNotifications, 200, 'private owner notifications');
  const privateOwnerNotificationsPayload = await getJson<{ notifications: Array<any> }>(privateOwnerNotifications);
  const followRequestNotification = privateOwnerNotificationsPayload.notifications.find((notification) => notification.type === 'follow_request');
  expect(followRequestNotification, 'Follow request notification should exist');
  const followRequestMetadata = parseMetadata(followRequestNotification.metadata);
  expect(followRequestMetadata?.requestId, 'Follow request notification should expose requestId');

  const acceptFollowRequest = await request(`/api/social/friend-request/${followRequestMetadata.requestId}`, {
    method: 'PUT',
    token: privateOwnerAuth.token,
    body: { status: 'accepted' },
  });
  await expectStatus(acceptFollowRequest, 200, 'accept follow request');

  const privateProfileApproved = await request(`/api/profile/${privateOwner.username}`, {
    token: viewerAuth.token,
  });
  await expectStatus(privateProfileApproved, 200, 'approved private profile');
  const privateProfileApprovedPayload = await getJson<any>(privateProfileApproved);
  expect(privateProfileApprovedPayload.apps.some((app: any) => app.packageName === 'com.full.private.reco'), 'Approved private follow should expose private visible apps');

  const searchAppsAfterPrivateFollow = await request('/api/apps/search?q=private&limit=10', {
    token: viewerAuth.token,
  });
  await expectStatus(searchAppsAfterPrivateFollow, 200, 'search apps after private follow');
  const searchAppsAfterPayload = await getJson<{ apps: Array<{ packageName: string }> }>(searchAppsAfterPrivateFollow);
  expect(searchAppsAfterPayload.apps.some((app) => app.packageName === 'com.full.private.reco'), 'Private apps should be searchable after follow approval');

  const recommendedAfterPrivateFollow = await request('/api/apps/recommended', {
    token: viewerAuth.token,
  });
  await expectStatus(recommendedAfterPrivateFollow, 200, 'recommended after private follow');
  const recommendedAfterPayload = await getJson<{ apps: Array<{ packageName: string }> }>(recommendedAfterPrivateFollow);
  expect(recommendedAfterPayload.apps.some((app) => app.packageName === 'com.full.private.reco'), 'Private recommendation app should be suggested after follow approval');

  const publicOwnerAppsResponse = await request('/api/apps/me', {
    token: publicOwnerAuth.token,
  });
  await expectStatus(publicOwnerAppsResponse, 200, 'public owner apps');
  const publicOwnerAppsPayload = await getJson<{ apps: Array<{ id: string; packageName: string }> }>(publicOwnerAppsResponse);
  const laterRevealApp = publicOwnerAppsPayload.apps.find((app) => app.packageName === 'com.full.public.later');
  expect(laterRevealApp?.id, 'Later reveal app should exist');

  const revealLaterApp = await request(`/api/apps/${laterRevealApp.id}/visibility`, {
    method: 'PUT',
    token: publicOwnerAuth.token,
    body: { isVisible: true },
  });
  await expectStatus(revealLaterApp, 200, 'reveal later app');

  const viewerNotificationsAfterReveal = await request('/api/notifications', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerNotificationsAfterReveal, 200, 'viewer notifications after reveal');
  const viewerNotificationsAfterRevealPayload = await getJson<{ notifications: Array<any> }>(viewerNotificationsAfterReveal);
  const newAppNotification = viewerNotificationsAfterRevealPayload.notifications.find((notification) => notification.type === 'new_app');
  expect(newAppNotification, 'Follower should receive new_app notification after visibility change');
  expect(parseMetadata(newAppNotification.metadata)?.packageName === 'com.full.public.later', 'new_app notification should include revealed package name');

  const appDetailResponse = await request('/api/apps/catalog/com.full.shared', {
    token: viewerAuth.token,
  });
  await expectStatus(appDetailResponse, 200, 'app detail shared');
  const appDetailPayload = await getJson<{ users: Array<{ username: string }> }>(appDetailResponse);
  expect(appDetailPayload.users.some((user) => user.username === publicOwner.username), 'App detail should show followed public owner');
  expect(appDetailPayload.users.some((user) => user.username === privateOwner.username), 'App detail should show followed private owner');

  const createCommentResponse = await request('/api/apps/catalog/com.full.shared/comments', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      message: 'Full smoke comment',
    },
  });
  await expectStatus(createCommentResponse, 201, 'create app comment');
  const createdCommentPayload = await getJson<{ comment: { id: string } }>(createCommentResponse);

  const likeCommentResponse = await request(`/api/apps/catalog/com.full.shared/comments/${createdCommentPayload.comment.id}/like`, {
    method: 'POST',
    token: publicOwnerAuth.token,
  });
  await expectStatus(likeCommentResponse, 200, 'like comment');

  const commentsAfterLike = await request('/api/apps/catalog/com.full.shared/comments?limit=20', {
    token: publicOwnerAuth.token,
  });
  await expectStatus(commentsAfterLike, 200, 'comments after like');
  const commentsAfterLikePayload = await getJson<{ comments: Array<{ id: string; likesCount: number; likedByViewer: boolean }> }>(commentsAfterLike);
  const likedComment = commentsAfterLikePayload.comments.find((comment) => comment.id === createdCommentPayload.comment.id);
  expect(likedComment?.likedByViewer === true && likedComment.likesCount >= 1, 'Liked comment should reflect viewer like state');

  const unlikeCommentResponse = await request(`/api/apps/catalog/com.full.shared/comments/${createdCommentPayload.comment.id}/like`, {
    method: 'DELETE',
    token: publicOwnerAuth.token,
  });
  await expectStatus(unlikeCommentResponse, 200, 'unlike comment');

  const commentsAfterUnlike = await request('/api/apps/catalog/com.full.shared/comments?limit=20', {
    token: publicOwnerAuth.token,
  });
  await expectStatus(commentsAfterUnlike, 200, 'comments after unlike');
  const commentsAfterUnlikePayload = await getJson<{ comments: Array<{ id: string; likesCount: number; likedByViewer: boolean }> }>(commentsAfterUnlike);
  const unlikedComment = commentsAfterUnlikePayload.comments.find((comment) => comment.id === createdCommentPayload.comment.id);
  expect(unlikedComment?.likedByViewer === false, 'Unliked comment should clear viewer like state');

  const createCollectionResponse = await request('/api/collections', {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      title: 'Viewer Collection',
      description: 'Full smoke collection',
      isPublic: true,
      apps: [
        {
          packageName: 'com.full.shared',
          appName: 'Shared Notes',
          platform: 'android',
        },
      ],
    },
  });
  await expectStatus(createCollectionResponse, 200, 'create collection');
  const createdCollectionPayload = await getJson<{ collection: { id: string } }>(createCollectionResponse);

  const addCollectionAppResponse = await request(`/api/collections/${createdCollectionPayload.collection.id}/apps`, {
    method: 'POST',
    token: viewerAuth.token,
    body: {
      packageName: 'com.full.public.reco',
      appName: 'Public Reco',
      platform: 'android',
    },
  });
  await expectStatus(addCollectionAppResponse, 200, 'add app to collection');
  const addedCollectionAppPayload = await getJson<{ app: { id: string } }>(addCollectionAppResponse);

  const myCollectionsResponse = await request('/api/collections/my', {
    token: viewerAuth.token,
  });
  await expectStatus(myCollectionsResponse, 200, 'my collections');
  const myCollectionsPayload = await getJson<{ collections: Array<{ id: string; appCount: number }> }>(myCollectionsResponse);
  const viewerCollection = myCollectionsPayload.collections.find((collection) => collection.id === createdCollectionPayload.collection.id);
  expect(viewerCollection?.appCount === 2, 'My collections should include both collection apps');

  const updateCollectionResponse = await request(`/api/collections/${createdCollectionPayload.collection.id}`, {
    method: 'PUT',
    token: viewerAuth.token,
    body: {
      title: 'Viewer Collection Updated',
    },
  });
  await expectStatus(updateCollectionResponse, 200, 'update collection');

  const collectionByIdResponse = await request(`/api/collections/${createdCollectionPayload.collection.id}`, {
    token: viewerAuth.token,
  });
  await expectStatus(collectionByIdResponse, 200, 'collection by id');
  const collectionByIdPayload = await getJson<{ collection: { title: string; apps: Array<{ id: string }> } }>(collectionByIdResponse);
  expect(collectionByIdPayload.collection.title === 'Viewer Collection Updated', 'Collection update should persist new title');

  const userCollectionsResponse = await request(`/api/collections/user/${viewer.username}`);
  await expectStatus(userCollectionsResponse, 200, 'public collections by user');
  const userCollectionsPayload = await getJson<{ collections: Array<{ id: string }> }>(userCollectionsResponse);
  expect(userCollectionsPayload.collections.some((collection) => collection.id === createdCollectionPayload.collection.id), 'Public collection should be discoverable by username');

  const removeCollectionAppResponse = await request(`/api/collections/${createdCollectionPayload.collection.id}/apps/${addedCollectionAppPayload.app.id}`, {
    method: 'DELETE',
    token: viewerAuth.token,
  });
  await expectStatus(removeCollectionAppResponse, 200, 'remove collection app');

  const deleteCollectionResponse = await request(`/api/collections/${createdCollectionPayload.collection.id}`, {
    method: 'DELETE',
    token: viewerAuth.token,
  });
  await expectStatus(deleteCollectionResponse, 200, 'delete collection');

  const viewerHighlightsResponse = await request('/api/notifications/highlights', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerHighlightsResponse, 200, 'viewer highlights');
  const viewerHighlightsPayload = await getJson<{ digest: { summary: string }; milestones: Array<{ title: string }> }>(viewerHighlightsResponse);
  expect(typeof viewerHighlightsPayload.digest.summary === 'string', 'Highlights should include digest summary');
  expect(viewerHighlightsPayload.milestones.length > 0, 'Highlights should include milestones');

  const firstViewerNotification = viewerNotificationsAfterRevealPayload.notifications[0];
  expect(firstViewerNotification?.id, 'Viewer notifications should include at least one item');

  const markNotificationReadResponse = await request(`/api/notifications/${firstViewerNotification.id}/read`, {
    method: 'PUT',
    token: viewerAuth.token,
  });
  await expectStatus(markNotificationReadResponse, 200, 'mark notification read');

  const markAllNotificationsReadResponse = await request('/api/notifications/read-all', {
    method: 'PUT',
    token: viewerAuth.token,
  });
  await expectStatus(markAllNotificationsReadResponse, 200, 'mark all notifications read');

  const viewerNotificationsAfterReadAll = await request('/api/notifications', {
    token: viewerAuth.token,
  });
  await expectStatus(viewerNotificationsAfterReadAll, 200, 'viewer notifications after read all');
  const viewerNotificationsAfterReadAllPayload = await getJson<{ notifications: Array<{ isRead: boolean }> }>(viewerNotificationsAfterReadAll);
  expect(viewerNotificationsAfterReadAllPayload.notifications.every((notification) => notification.isRead === true), 'All viewer notifications should be marked read');

  const followingFeedResponse = await request('/api/social/feed/following?suggestions=5', {
    token: viewerAuth.token,
  });
  await expectStatus(followingFeedResponse, 200, 'following feed');
  const followingFeedPayload = await getJson<{
    following: Array<{ username: string }>;
    suggestions: Array<{ username: string }>;
  }>(followingFeedResponse);
  expect(followingFeedPayload.following.some((user) => user.username === publicOwner.username), 'Following feed should include public owner');
  expect(followingFeedPayload.following.some((user) => user.username === privateOwner.username), 'Following feed should include approved private owner');
  expect(!followingFeedPayload.suggestions.some((user) => user.username === publicOwner.username), 'Suggestions should exclude already followed users');
  expect(!followingFeedPayload.suggestions.some((user) => user.username === privateOwner.username), 'Suggestions should exclude approved private users');

  console.log('Full smoke tests passed');
}

main().catch((error) => {
  console.error('Full smoke tests failed');
  console.error(error);
  process.exit(1);
});
