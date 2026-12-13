import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';

import { isFootballChartsKeyConfigured } from '../api/config';
import { normalizeSnapshotMatchDay } from '../api/normalizeMatchDay';
import { getStalePersistedCache } from '../api/leagueCache';
import { fetchLeagueSnapshot } from '../api/footballCharts';
import type { LeagueSnapshot } from '../api/types';
import type { LeagueConfig } from '../constants/leagues';
type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: LeagueSnapshot };

function shouldHydrateStale(snapshot: LeagueSnapshot): boolean {
  if (!isFootballChartsKeyConfigured()) {
    return true;
  }
  return (
    snapshot.dataSource !== 'openfoot' && snapshot.dataSource !== 'bundled'
  );
}

export function useLeagueData(league: LeagueConfig) {
  const isFocused = useIsFocused();
  const [state, setState] = useState<State>({ status: 'loading' });
  const hydratedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    hydratedRef.current = false;
    let cancelled = false;
    void getStalePersistedCache(league.id).then((stale) => {
      if (cancelled || !stale || !shouldHydrateStale(stale)) {
        return;
      }
      hydratedRef.current = true;
      setState({
        status: 'ready',
        data: normalizeSnapshotMatchDay({ ...stale, fromCache: true }),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [league.id]);

  const applyStale = useCallback((stale: LeagueSnapshot) => {
    hydratedRef.current = true;
    setState({
      status: 'ready',
      data: normalizeSnapshotMatchDay({ ...stale, fromCache: true }),
    });
  }, []);

  const load = useCallback(
    async (options?: { force?: boolean }) => {
      const force = options?.force ?? false;

      if (!force) {
        const stale = await getStalePersistedCache(league.id);
        if (stale && shouldHydrateStale(stale)) {
          applyStale(stale);
        } else if (!hydratedRef.current) {
          setState({ status: 'loading' });
        }
      } else if (!hydratedRef.current) {
        setState({ status: 'loading' });
      }

      try {
        const data = await fetchLeagueSnapshot(league, { force });
        if (!mountedRef.current) {
          return;
        }
        hydratedRef.current = true;
        setState({ status: 'ready', data: normalizeSnapshotMatchDay(data) });
      } catch (error) {
        if (!mountedRef.current) {
          return;
        }
        const stale = await getStalePersistedCache(league.id);
        if (stale && shouldHydrateStale(stale)) {
          applyStale(stale);
          return;
        }
        const message =
          error instanceof Error ? error.message : '데이터를 불러오지 못했습니다.';
        setState((prev) =>
          prev.status === 'ready' ? prev : { status: 'error', message },
        );
      }
    },
    [applyStale, league],
  );

  useEffect(() => {
    if (!isFocused) {
      return;
    }
    void load({ force: false });
  }, [isFocused, league.id, load]);

  return {
    state,
    reload: () => load({ force: false }),
    apiKeyConfigured: isFootballChartsKeyConfigured(),
  };
}