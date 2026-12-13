import type { MatchDaySummary, MatchInfo, RecentResultsSummary } from './types';

type LegacyNext = {
  kind: 'next';
  nextMatch?: MatchInfo;
  message?: string;
  heading?: string;
  matches?: MatchInfo[];
};

type LegacyToday = {
  kind: 'today';
  heading?: string;
  matches?: MatchInfo[];
  footnote?: string;
};

export function normalizeMatchDay(
  raw: MatchDaySummary | LegacyNext | LegacyToday | null | undefined,
): MatchDaySummary {
  if (!raw || typeof raw !== 'object' || !('kind' in raw)) {
    return {
      kind: 'offseason',
      message: '일정 정보를 불러올 수 없습니다.',
    };
  }

  if (raw.kind === 'offseason') {
    return raw;
  }

  if (raw.kind === 'next') {
    const legacy = raw as LegacyNext;
    const matches =
      Array.isArray(legacy.matches) && legacy.matches.length > 0
        ? legacy.matches
        : legacy.nextMatch
          ? [legacy.nextMatch]
          : [];
    return {
      kind: 'next',
      heading: legacy.heading ?? '다음 일정',
      matches,
      message: legacy.message ?? '',
    };
  }

  if (raw.kind === 'today') {
    const today = raw as LegacyToday;
    return {
      kind: 'today',
      heading: today.heading ?? '오늘의 경기',
      matches: Array.isArray(today.matches) ? today.matches : [],
      footnote: today.footnote,
    };
  }

  return {
    kind: 'offseason',
    message: '일정 정보를 불러올 수 없습니다.',
  };
}

export function normalizeRecentResults(
  raw: RecentResultsSummary | null | undefined,
): RecentResultsSummary {
  if (!raw || typeof raw !== 'object' || !('kind' in raw)) {
    return {
      kind: 'empty',
      message: '경기 결과를 불러올 수 없습니다.',
    };
  }

  if (raw.kind === 'empty') {
    return raw;
  }

  return {
    kind: 'round',
    heading: raw.heading ?? '경기 결과',
    matches: Array.isArray(raw.matches) ? raw.matches : [],
    footnote: raw.footnote,
  };
}

export function normalizeSnapshotMatchDay<T extends { matchDay: MatchDaySummary }>(
  snapshot: T,
): T & { recentResults: RecentResultsSummary } {
  const withResults = snapshot as T & {
    recentResults?: RecentResultsSummary;
  };
  const recent = normalizeRecentResults(withResults.recentResults);

  return {
    ...snapshot,
    matchDay: normalizeMatchDay(snapshot.matchDay),
    recentResults: recent,
  };
}