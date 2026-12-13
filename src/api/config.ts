import Constants from 'expo-constants';

/** Football-Charts API 키 ( .env → app.config extra → Metro EXPO_PUBLIC ) */
export function getFootballChartsApiKey(): string | undefined {
  const extra = Constants.expoConfig?.extra as
    | { footballChartsApiKey?: string }
    | undefined;

  const candidates = [
    process.env.EXPO_PUBLIC_FOOTBALL_CHARTS_API_KEY,
    extra?.footballChartsApiKey,
  ];

  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return undefined;
}

export function isFootballChartsKeyConfigured(): boolean {
  return Boolean(getFootballChartsApiKey());
}