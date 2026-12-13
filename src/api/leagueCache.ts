import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LeagueId } from '../constants/leagues';
import { isFootballChartsKeyConfigured } from './config';
import type { LeagueSnapshot } from './types';

/** 옛 캐시(경기 1개·nextMatch 형식) 무효화 */
export const CACHE_SCHEMA_VERSION = 2;

const STORAGE_PREFIX = 'soccer-table:v5:league:';
/** 키 없을 때 */
export const CACHE_TTL_MS = 20 * 60 * 1000;
/** API 키 있을 때: 앱에서 한 번 받아 두고 오래 씀 */
export const CACHE_TTL_WITH_KEY_MS = 12 * 60 * 60 * 1000;

export function getCacheTtlMs(): number {
  return isFootballChartsKeyConfigured()
    ? CACHE_TTL_WITH_KEY_MS
    : CACHE_TTL_MS;
}

type CacheRecord = {
  schemaVersion: number;
  data: LeagueSnapshot;
  storedAt: number;
};

const memory = new Map<LeagueId, CacheRecord>();

function storageKey(id: LeagueId): string {
  return `${STORAGE_PREFIX}${id}`;
}

function isValidRecord(record: CacheRecord | null): record is CacheRecord {
  return (
    record !== null &&
    record.schemaVersion === CACHE_SCHEMA_VERSION &&
    Boolean(record.data)
  );
}

export function getMemoryCache(id: LeagueId, maxAgeMs = getCacheTtlMs()): LeagueSnapshot | null {
  const entry = memory.get(id);
  if (!entry || !isValidRecord(entry)) {
    return null;
  }
  if (Date.now() - entry.storedAt > maxAgeMs) {
    return null;
  }
  return entry.data;
}

export function getStaleMemoryCache(id: LeagueId): LeagueSnapshot | null {
  const entry = memory.get(id);
  if (!entry || !isValidRecord(entry)) {
    return null;
  }
  return entry.data;
}

export function setMemoryCache(
  id: LeagueId,
  data: LeagueSnapshot,
  storedAt = Date.now(),
): void {
  memory.set(id, { schemaVersion: CACHE_SCHEMA_VERSION, data, storedAt });
}

export async function getPersistedCache(
  id: LeagueId,
  maxAgeMs = getCacheTtlMs(),
): Promise<LeagueSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(id));
    if (!raw) {
      return null;
    }
    const entry = JSON.parse(raw) as CacheRecord;
    if (!isValidRecord(entry)) {
      return null;
    }
    if (Date.now() - entry.storedAt > maxAgeMs) {
      return null;
    }
    setMemoryCache(id, entry.data, entry.storedAt);
    return entry.data;
  } catch {
    return null;
  }
}

export async function getStalePersistedCache(id: LeagueId): Promise<LeagueSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(id));
    if (!raw) {
      return null;
    }
    const entry = JSON.parse(raw) as CacheRecord;
    if (!isValidRecord(entry)) {
      return null;
    }
    setMemoryCache(id, entry.data, entry.storedAt);
    return entry.data;
  } catch {
    return null;
  }
}

export async function setPersistedCache(id: LeagueId, data: LeagueSnapshot): Promise<void> {
  const storedAt = Date.now();
  const entry: CacheRecord = {
    schemaVersion: CACHE_SCHEMA_VERSION,
    data,
    storedAt,
  };
  memory.set(id, entry);
  try {
    await AsyncStorage.setItem(storageKey(id), JSON.stringify(entry));
  } catch {
    // ignore
  }
}

export async function clearAllLeagueCaches(): Promise<void> {
  memory.clear();
  const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
    k.startsWith('soccer-table:'),
  );
  if (keys.length > 0) {
    await AsyncStorage.multiRemove(keys);
  }
}