import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_TOKEN_KEY = 'authToken';
const USER_ID_KEY = 'userId';
const LEGACY_TOKEN_KEY = 'token';

export type StoredSession = {
  token: string | null;
  userId: string | null;
};

export const getStoredSession = async (): Promise<StoredSession> => {
  const values = await AsyncStorage.multiGet([AUTH_TOKEN_KEY, USER_ID_KEY, LEGACY_TOKEN_KEY]);
  const map = new Map(values);
  const token = map.get(AUTH_TOKEN_KEY) ?? map.get(LEGACY_TOKEN_KEY) ?? null;
  const userId = map.get(USER_ID_KEY) ?? null;

  return { token, userId };
};

export const saveStoredSession = async (token: string, userId: string) => {
  await AsyncStorage.multiSet([
    [AUTH_TOKEN_KEY, token],
    [USER_ID_KEY, userId],
  ]);
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
};

export const saveStoredUserId = async (userId: string) => {
  await AsyncStorage.setItem(USER_ID_KEY, userId);
};

export const getStoredUserId = async () => {
  const userId = await AsyncStorage.getItem(USER_ID_KEY);
  return userId ?? null;
};

export const clearStoredSession = async () => {
  await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, USER_ID_KEY, LEGACY_TOKEN_KEY]);
};
