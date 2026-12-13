import { LEAGUES } from '../constants/leagues';
import { isFootballChartsKeyConfigured } from './config';
import { ApiError, fetchLeagueSnapshot } from './footballCharts';
import { getPersistedCache } from './leagueCache';

let bootstrapPromise: Promise<void> | null = null;

/**
 * 앱 시작 시 리그 데이터를 순서대로 받아 디스크에 저장합니다.
 * 캐시가 유효하면(키 있을 때 12시간) 해당 리그는 건너뜁니다.
 */
export function bootstrapAllLeagues(): Promise<void> {
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    if (!isFootballChartsKeyConfigured()) {
      return;
    }

    for (const league of LEAGUES) {
      const cached = await getPersistedCache(league.id);
      if (cached) {
        continue;
      }
      try {
        await fetchLeagueSnapshot(league, { force: true });
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          break;
        }
      }
    }
  })();

  return bootstrapPromise;
}