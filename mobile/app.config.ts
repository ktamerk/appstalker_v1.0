import { ConfigContext, ExpoConfig } from 'expo/config';

const APP_NAME = 'Appstalker';
const APP_SLUG = 'appstalker';
const BUNDLE_ID = 'com.appstalker.mobile';
const ENABLE_DEVICE_SCAN = process.env.EXPO_PUBLIC_ENABLE_DEVICE_SCAN !== 'false';
const APP_VERSION = process.env.APP_VERSION ?? '1.0.0';
const IOS_BUILD_NUMBER = process.env.IOS_BUILD_NUMBER ?? '1';
const ANDROID_VERSION_CODE = Number.parseInt(process.env.ANDROID_VERSION_CODE ?? '1', 10);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  version: APP_VERSION,
  icon: './assets/app-icon.png',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  platforms: ['ios', 'android'],
  assetBundlePatterns: ['**/*'],
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: true,
    buildNumber: IOS_BUILD_NUMBER,
    infoPlist: {
      NSCameraUsageDescription: 'Appstalker uses the camera so you can update your profile photo.',
      NSPhotoLibraryUsageDescription: 'Appstalker uses your photo library so you can choose a profile photo.',
    },
  },
  android: {
    package: BUNDLE_ID,
    versionCode: Number.isFinite(ANDROID_VERSION_CODE) ? ANDROID_VERSION_CODE : 1,
  },
  extra: {
    ...config.extra,
    enableDeviceScan: ENABLE_DEVICE_SCAN,
    eas: {
      projectId: process.env.EAS_PROJECT_ID ?? '',
    },
  },
});
