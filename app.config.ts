import 'dotenv/config';

export default {
  name: 'Soccer Table',
  slug: 'soccer-table',
  version: '1.0.1',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  scheme: 'soccertable',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0F1419',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.mike008.soccertable',
    buildNumber: '1',
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#1B5E20',
    },
    predictiveBackGestureEnabled: false,
    package: 'com.mike008.soccertable',
    versionCode: 1,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: ['expo-image'],
  extra: {
    footballChartsApiKey: process.env.EXPO_PUBLIC_FOOTBALL_CHARTS_API_KEY ?? '',
    eas: {
      projectId: '12d387d2-7c78-4866-acb6-fccdf9a4bfd6',
    },
  },
  "updates": {
      "url": "https://u.expo.dev/12d387d2-7c78-4866-acb6-fccdf9a4bfd6"
    },
  "runtimeVersion": "1.0.1",
  owner: 'mike008'
};
