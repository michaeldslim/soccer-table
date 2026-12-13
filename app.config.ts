import 'dotenv/config';

export default {
  name: 'Soccer Table',
  slug: 'soccer-table',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0F1419',
  },
  ios: {
    supportsTablet: true,
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#1B5E20',
    },
    predictiveBackGestureEnabled: false,
    package: 'com.mike008.soccertable',
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: ['expo-image'],
  extra: {
    footballChartsApiKey: process.env.EXPO_PUBLIC_FOOTBALL_CHARTS_API_KEY ?? '',
  },
};