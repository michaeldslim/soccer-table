import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LeagueId } from '../constants/leagues';
import { getCacheTtlMs } from './leagueCache';
import type { TeamInsightsBundle } from './teamInsights';
import type { MatchModelRaw } from './teamInsights';

type Stored<T> = { data: T; storedAt: number };

const teamMem = new Map<string, Stored<TeamInsightsBundle>>();
const matchMem = new Map<string, Stored<MatchModelCacheEntry>>();

type MatchModelCacheEntry = {
  slug: string;
  homeTeam: string;
  awayTeam: string;
  matchDate: string;
  status: string;
  kickoffTime?: string;
  score?: string;
  ht?: string;
  predictions: MatchModelRaw | null;
};

function teamKey(leagueId: LeagueId, teamSlug: string, season: string): string {
  return `${leagueId}:${teamSlug}:${season}`;
}

function fresh<T>(record: Stored<T> | null | undefined, maxAgeMs: number): T | null {
  if (!record || Date.now() - record.storedAt > maxAgeMs) {
    return null;
  }
  return record.data;
}

export function getCachedTeamInsights(
  leagueId: LeagueId,
  teamSlug: string,
  season: string,
): TeamInsightsBundle | null {
  return fresh(teamMem.get(teamKey(leagueId, teamSlug, season)), getCacheTtlMs());
}

export async function setCachedTeamInsights(
  leagueId: LeagueId,
  teamSlug: string,
  season: string,
  data: TeamInsightsBundle,
): Promise<void> {
  const key = teamKey(leagueId, teamSlug, season);
  const record = { data, storedAt: Date.now() };
  teamMem.set(key, record);
  try {
    await AsyncStorage.setItem(`soccer-table:aux:v1:team:${key}`, JSON.stringify(record));
  } catch {
    // ignore
  }
}

export async function hydrateTeamInsightsCache(
  leagueId: LeagueId,
  teamSlug: string,
  season: string,
): Promise<TeamInsightsBundle | null> {
  const hit = getCachedTeamInsights(leagueId, teamSlug, season);
  if (hit) {
    return hit;
  }
  try {
    const raw = await AsyncStorage.getItem(
      `soccer-table:aux:v1:team:${teamKey(leagueId, teamSlug, season)}`,
    );
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Stored<TeamInsightsBundle>;
    const data = fresh(parsed, getCacheTtlMs());
    if (data) {
      teamMem.set(teamKey(leagueId, teamSlug, season), parsed);
    }
    return data;
  } catch {
    return null;
  }
}

export function getCachedMatchModel(slug: string): MatchModelCacheEntry | null {
  return fresh(matchMem.get(slug), getCacheTtlMs());
}

export function setCachedMatchModel(
  slug: string,
  data: MatchModelCacheEntry,
): void {
  matchMem.set(slug, { data, storedAt: Date.now() });
}