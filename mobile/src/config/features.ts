import { Platform } from 'react-native';

declare const __DEV__: boolean;

const parseBoolean = (value?: string) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
};

const scanOverride = parseBoolean(process.env.EXPO_PUBLIC_ENABLE_DEVICE_SCAN);

export const FEATURE_FLAGS = {
  enableDeviceScan: Platform.OS === 'android' && (scanOverride ?? true),
};
