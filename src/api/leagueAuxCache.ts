import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LeagueId } from '../constants/leagues';
import { getCacheTtlMs } from './leagueCache';

const PREFIX = 'soccer-table:aux:v1:';

type Stored<T> = {
  data: T;
  storedAt: number;
};

const memFixtures = new Map<LeagueId, Stored<FixturesPayload>>();
const memProjection = new Map<LeagueId, Stored<ProjectionPayload>>();

export type FixtureMatchRow = {
    slug?: string;
    home_team: string;
    away_team: string;
    match_date: string;
    time?: string;
    status: string;
    model_predictions?: Record<string, { raw?: Record<string, number> }>;
};

export type FixturesPayload = {
  matches?: FixtureMatchRow[];
};

export type ProjectionPayload = {
  table_crowns_champion?: boolean;
  projection?: {
    run_date?: string;
    teams?: Record<
      string,
      {
        title?: number;
        top4?: number;
        bottom3?: number;
        mean_pts?: number;
        p10_pts?: number;
        p90_pts?: number;
        pts_now?: number;
        played?: number;
      }
    >;
  };
};

function fresh<T>(record: Stored<T> | null | undefined, maxAgeMs: number): T | null {
  if (!record) {
    return null;
  }
  if (Date.now() - record.storedAt > maxAgeMs) {
    return null;
  }
  return record.data;
}

export async function setLeagueFixturesCache(
  leagueId: LeagueId,
  data: FixturesPayload,
): Promise<void> {
  const record = { data, storedAt: Date.now() };
  memFixtures.set(leagueId, record);
  try {
    await AsyncStorage.setItem(
      `${PREFIX}fixtures:${leagueId}`,
      JSON.stringify(record),
    );
  } catch {
    // ignore
  }
}

export async function getLeagueFixturesCache(
  leagueId: LeagueId,
): Promise<FixturesPayload | null> {
  const ttl = getCacheTtlMs();
  const fromMem = fresh(memFixtures.get(leagueId), ttl);
  if (fromMem) {
    return fromMem;
  }
  try {
    const raw = await AsyncStorage.getItem(`${PREFIX}fixtures:${leagueId}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Stored<FixturesPayload>;
    const data = fresh(parsed, ttl);
    if (data) {
      memFixtures.set(leagueId, parsed);
    }
    return data;
  } catch {
    return null;
  }
}

export async function setLeagueProjectionCache(
  leagueId: LeagueId,
  data: ProjectionPayload,
): Promise<void> {
  const record = { data, storedAt: Date.now() };
  memProjection.set(leagueId, record);
  try {
    await AsyncStorage.setItem(
      `${PREFIX}projection:${leagueId}`,
      JSON.stringify(record),
    );
  } catch {
    // ignore
  }
}

export async function getLeagueProjectionCache(
  leagueId: LeagueId,
): Promise<ProjectionPayload | null> {
  const ttl = getCacheTtlMs();
  const fromMem = fresh(memProjection.get(leagueId), ttl);
  if (fromMem) {
    return fromMem;
  }
  try {
    const raw = await AsyncStorage.getItem(`${PREFIX}projection:${leagueId}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Stored<ProjectionPayload>;
    const data = fresh(parsed, ttl);
    if (data) {
      memProjection.set(leagueId, parsed);
    }
    return data;
  } catch {
    return null;
  }
}