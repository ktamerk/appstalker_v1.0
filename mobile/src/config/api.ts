import { Platform } from 'react-native';

// __DEV__ global for TypeScript
// eslint-disable-next-line no-undef
declare const __DEV__: boolean;

const EMULATOR_BASE_URL = 'http://10.0.2.2:5000';
const DEFAULT_PRODUCTION_BASE_URL = 'https://api.appstalker.app';

const normalizeBaseUrl = (value: string) => value.replace(/\/+$/, '');
const toWsUrl = (value: string) => {
  const normalized = normalizeBaseUrl(value);
  const base = normalized.replace(/^http/i, 'ws');
  return base.endsWith('/ws') ? base : `${base}/ws`;
};

const getBaseUrl = () => {
  const override = process.env.EXPO_PUBLIC_API_URL;
  if (override) {
    return normalizeBaseUrl(override);
  }

  if (__DEV__) {
    if (Platform.OS === 'android') {
      return EMULATOR_BASE_URL;
    }
    return 'http://localhost:5000';
  }

  return DEFAULT_PRODUCTION_BASE_URL;
};

const getWsUrl = () => {
  const wsOverride = process.env.EXPO_PUBLIC_WS_URL;
  if (wsOverride) {
    return wsOverride;
  }

  const apiOverride = process.env.EXPO_PUBLIC_API_URL;
  if (apiOverride) {
    return toWsUrl(apiOverride);
  }

  if (__DEV__) {
    if (Platform.OS === 'android') {
      return toWsUrl(EMULATOR_BASE_URL);
    }
    return toWsUrl('http://localhost:5000');
  }
  return toWsUrl(DEFAULT_PRODUCTION_BASE_URL);
};

export const API_CONFIG = {
  BASE_URL: getBaseUrl(),
  WS_URL: getWsUrl(),
};

export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: '/api/auth/register',
    LOGIN: '/api/auth/login',
  },
  PROFILE: {
    ME: '/api/profile/me',
    USER: (username: string) => `/api/profile/${username}`,
    UPDATE: '/api/profile/me',
    SEARCH: (query: string) => `/api/profile/search/${query}`,
    LIKED: '/api/profile/liked',
    LINKS: '/api/profile/links',
    LINK: (linkId: string) => `/api/profile/links/${linkId}`,
  },
  APPS: {
    SYNC: '/api/apps/sync',
    SELECT: '/api/apps/selection',
    ME: '/api/apps/me',
    MY_APPS: '/api/apps/me',
    VISIBILITY: (appId: string) => `/api/apps/${appId}/visibility`,
    VISIBILITY_BULK: '/api/apps/visibility/bulk',
    TRENDING: '/api/apps/trending',
    RECOMMENDED: '/api/apps/recommended',
    SEARCH: (query: string) => `/api/apps/search?q=${encodeURIComponent(query)}`,
    SEARCH_USERS: (packageName: string) => `/api/apps/search/${packageName}/users`,
    CATALOG_FEATURED: '/api/apps/catalog/featured',
    CATALOG_SEARCH: (query: string) => `/api/apps/catalog/search?q=${encodeURIComponent(query)}`,
    DETAIL: (packageName: string) => `/api/apps/catalog/${packageName}`,
    COMMENTS: (packageName: string) => `/api/apps/catalog/${packageName}/comments`,
    COMMENT_LIKE: (packageName: string, commentId: string) =>
      `/api/apps/catalog/${packageName}/comments/${commentId}/like`,
  },
  SOCIAL: {
    FOLLOW: (userId: string) => `/api/social/follow/${userId}`,
    UNFOLLOW: (userId: string) => `/api/social/follow/${userId}`,
    FOLLOWERS: '/api/social/followers',
    FOLLOWING: '/api/social/following',
    FEED_FOLLOWING: '/api/social/feed/following',
    DISCOVER: '/api/social/discover',
    DISCOVER_PERSONALIZED: '/api/social/discover/personalized',
    SIMILAR: '/api/social/similar',
    FRIEND_REQUEST: (userId: string) => `/api/social/friend-request/${userId}`,
    UPDATE_REQUEST: (requestId: string) => `/api/social/friend-request/${requestId}`,
    FRIEND_REQUESTS: '/api/social/friend-requests',
    LIKE: (profileId: string) => `/api/social/like/${profileId}`,
    UNLIKE: (profileId: string) => `/api/social/like/${profileId}`,
  },
  NOTIFICATIONS: {
    ALL: '/api/notifications',
    MARK_READ: (id: string) => `/api/notifications/${id}/read`,
    READ_ALL: '/api/notifications/read-all',
    HIGHLIGHTS: '/api/notifications/highlights',
  },
  COLLECTIONS: {
    MY: '/api/collections/my',
    USER: (username: string) => `/api/collections/user/${username}`,
    GET: (id: string) => `/api/collections/${id}`,
    CREATE: '/api/collections',
    UPDATE: (id: string) => `/api/collections/${id}`,
    DELETE: (id: string) => `/api/collections/${id}`,
    ADD_APP: (id: string) => `/api/collections/${id}/apps`,
    REMOVE_APP: (id: string, appId: string) => `/api/collections/${id}/apps/${appId}`,
  },
};
