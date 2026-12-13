import type { LeagueConfig } from '../constants/leagues';
import { getFootballChartsApiKey, isFootballChartsKeyConfigured } from './config';
import type { LeagueId } from '../constants/leagues';
import { normalizeSnapshotMatchDay } from './normalizeMatchDay';
import {
  getCacheTtlMs,
  getMemoryCache,
  getPersistedCache,
  getStaleMemoryCache,
  getStalePersistedCache,
  setPersistedCache,
} from './leagueCache';
import {
  setLeagueFixturesCache,
  setLeagueProjectionCache,
  type FixtureMatchRow,
  type FixturesPayload,
  type ProjectionPayload,
} from './leagueAuxCache';
import {
  fetchOpenFootSnapshot,
  supportsOpenFootFallback,
} from './openFootFallback';
import { canCallFootballCharts, recordFootballChartsCalls } from './requestBudget';
import type {
  LeagueSnapshot,
  MatchDaySummary,
  MatchInfo,
  RecentResultsSummary,
  TableRow,
} from './types';
import { formatKickoffForDevice, sortKeyForMatch } from '../utils/kickoff';
import {
  isActiveMatchDay,
  resolveDisplayRoundDate,
  userCalendarToday,
} from '../utils/matchDay';

const BASE_URL = 'https://api.football-charts.com/api/v1';

const inFlight = new Map<LeagueId, Promise<LeagueSnapshot>>();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const CACHE_TTL_NO_KEY_MS = 24 * 60 * 60 * 1000;

function hasApiKey(): boolean {
  return isFootballChartsKeyConfigured();
}

function cacheTtlMs(): number {
  return hasApiKey() ? getCacheTtlMs() : CACHE_TTL_NO_KEY_MS;
}

function isFallbackSnapshot(snapshot: LeagueSnapshot): boolean {
  return snapshot.dataSource === 'openfoot' || snapshot.dataSource === 'bundled';
}

function authHeaders(): HeadersInit {
  const key = getFootballChartsApiKey();
  if (!key) {
    return {};
  }
  return {
    'X-API-Key': key,
    Authorization: `Bearer ${key}`,
  };
}

const FETCH_TIMEOUT_MS = 20_000;

export async function fetchFootballChartsJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: {
        Accept: 'application/json',
        ...authHeaders(),
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('요청 시간이 초과되었습니다. 네트워크를 확인한 뒤 다시 시도하세요.', 0);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const detail = body ? `: ${body.slice(0, 120)}` : '';
    throw new ApiError(`API ${response.status}${detail}`, response.status);
  }

  return response.json() as Promise<T>;
}

function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

type TeamsResponse = {
  teams: Array<{
    team: string;
    slug: string;
    logo_url?: string;
  }>;
};

type TableResponse = {
  league: string;
  season: string;
  season_state?: string;
  table: Array<{
    team: string;
    position: number;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goals_for: number;
    goals_against: number;
    goal_difference: number;
    points: number;
    last_5_form?: string;
  }>;
};

type RawResultMatch = {
  home_team?: string;
  away_team?: string;
  homeTeam?: string;
  awayTeam?: string;
  match_date?: string;
  date?: string;
  time?: string;
  status?: string;
  home_score?: number;
  away_score?: number;
  score?: string;
  kickoff_utc?: string;
};

type NormalizedResultMatch = {
  home_team: string;
  away_team: string;
  match_date: string;
  time?: string;
  status: string;
  home_score?: number;
  away_score?: number;
  kickoff_utc?: string;
};

type ResultsResponse = {
  season: string;
  season_state?: string;
  matches: NormalizedResultMatch[];
};

type FixturesResponse = FixturesPayload;

function formatMatchTime(time?: string): string | undefined {
  if (!time) {
    return undefined;
  }
  return time.length >= 5 ? time.slice(0, 5) : time;
}

function parseScore(score?: string): { home?: number; away?: number } {
  if (!score || !score.includes(':')) {
    return {};
  }
  const [home, away] = score.split(':').map((part) => Number(part.trim()));
  if (Number.isNaN(home) || Number.isNaN(away)) {
    return {};
  }
  return { home, away };
}

function normalizeResultMatch(raw: RawResultMatch): NormalizedResultMatch | null {
  const home_team = raw.home_team ?? raw.homeTeam;
  const away_team = raw.away_team ?? raw.awayTeam;
  const match_date = raw.match_date ?? raw.date;
  if (!home_team || !away_team || !match_date) {
    return null;
  }

  const fromScoreString = parseScore(raw.score);
  const home_score = raw.home_score ?? fromScoreString.home;
  const away_score = raw.away_score ?? fromScoreString.away;
  const hasScore = home_score !== undefined && away_score !== undefined;

  return {
    home_team,
    away_team,
    match_date,
    time: formatMatchTime(raw.time),
    status: raw.status ?? (hasScore ? 'finished' : 'finished'),
    home_score,
    away_score,
    kickoff_utc: raw.kickoff_utc,
  };
}

function normalizeResultsResponse(raw: {
  season: string;
  season_state?: string;
  matches: RawResultMatch[];
}): ResultsResponse {
  const matches = raw.matches
    .map(normalizeResultMatch)
    .filter((m): m is NormalizedResultMatch => m !== null);
  return {
    season: raw.season,
    season_state: raw.season_state,
    matches,
  };
}

type TeamDirectoryEntry = {
  slug: string;
  logoUrl?: string;
};

function teamDirectory(teams: TeamsResponse): Map<string, TeamDirectoryEntry> {
  const map = new Map<string, TeamDirectoryEntry>();
  for (const entry of teams.teams) {
    map.set(entry.team, {
      slug: entry.slug,
      logoUrl: entry.logo_url,
    });
  }
  return map;
}

function mapStandingRow(
  row: TableResponse['table'][number],
  directory: Map<string, TeamDirectoryEntry>,
): TableRow {
  const meta = directory.get(row.team);
  return {
    position: row.position,
    team: row.team,
    teamSlug: meta?.slug,
    logoUrl: meta?.logoUrl,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.goals_for,
    goalsAgainst: row.goals_against,
    goalDifference: row.goal_difference,
    points: row.points,
    form: row.last_5_form,
  };
}

function mapMatch(
  league: LeagueConfig,
  m: ResultsResponse['matches'][number] | FixtureMatchRow,
): MatchInfo {
  const scored = m as ResultsResponse['matches'][number];
  const time = formatMatchTime(m.time);
  const localTime = scored.kickoff_utc
    ? new Intl.DateTimeFormat(undefined, {
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(scored.kickoff_utc))
    : formatKickoffForDevice(m.match_date, time, league.matchTimeZone);
  return {
    homeTeam: m.home_team,
    awayTeam: m.away_team,
    date: m.match_date,
    time,
    localTime,
    status: m.status,
    homeScore: scored.home_score,
    awayScore: scored.away_score,
  };
}

function isScheduledStatus(status: string): boolean {
  return status === 'scheduled' || status === 'live' || status === 'in_play';
}

function isFinishedWithScore(m: NormalizedResultMatch): boolean {
  return m.home_score !== undefined && m.away_score !== undefined;
}

function latestFinishedDate(results: ResultsResponse): string | undefined {
  let latest: string | undefined;
  for (const m of results.matches) {
    if (!isFinishedWithScore(m)) {
      continue;
    }
    if (!latest || m.match_date > latest) {
      latest = m.match_date;
    }
  }
  return latest;
}

function previousResultDate(
  results: ResultsResponse,
  displayRoundDate: string,
): string | undefined {
  let latestBefore: string | undefined;
  for (const m of results.matches) {
    if (!isFinishedWithScore(m)) {
      continue;
    }
    if (m.match_date >= displayRoundDate) {
      continue;
    }
    if (!latestBefore || m.match_date > latestBefore) {
      latestBefore = m.match_date;
    }
  }
  return latestBefore ?? latestFinishedDate(results);
}

function resultsFootnote(
  results: ResultsResponse,
  userToday: string,
): string | undefined {
  const latest = latestFinishedDate(results);
  if (latest && latest < userToday) {
    return `참고: API 결과는 ${latest} 경기까지 반영되어 있어, 최신 스코어는 늦게 올라올 수 있습니다.`;
  }
  return undefined;
}

function buildMatchDay(
  league: LeagueConfig,
  results: ResultsResponse,
  fixtures: FixturesResponse,
): MatchDaySummary {
  const fixtureList = fixtures.matches ?? [];
  const roundDate = resolveDisplayRoundDate(league, fixtureList);
  const userToday = userCalendarToday();

  const scheduledOnRound = fixtureList
    .filter((m) => m.match_date === roundDate && isScheduledStatus(m.status))
    .map((m) => mapMatch(league, m));

  const finishedOnRound = results.matches
    .filter(
      (m) =>
        m.match_date === roundDate || isActiveMatchDay(league, m),
    )
    .map((m) => mapMatch(league, m));

  const roundMatches = sortMatches(
    league,
    mergeTodayMatches(finishedOnRound, scheduledOnRound),
  );

  const footnote = resultsFootnote(results, userToday);

  if (roundMatches.length > 0) {
    const onlyScheduled =
      scheduledOnRound.length > 0 && finishedOnRound.length === 0;
    const heading =
      roundDate === userToday
        ? onlyScheduled
          ? `경기 일정 (${formatDisplayDate(roundDate)})`
          : '오늘의 경기'
        : `경기 일정 (${formatDisplayDate(roundDate)})`;

    return {
      kind: 'today',
      heading,
      matches: roundMatches,
      footnote,
    };
  }

  if (results.season_state === 'complete') {
    return {
      kind: 'offseason',
      message: `${results.season} 시즌이 종료되었습니다. 새 시즌 일정이 공개되면 표시됩니다.`,
    };
  }

  return {
    kind: 'offseason',
    message: '예정된 경기 정보를 찾을 수 없습니다.',
  };
}

function buildRecentResults(
  league: LeagueConfig,
  results: ResultsResponse,
  fixtures: FixturesResponse,
): RecentResultsSummary {
  const displayRoundDate = resolveDisplayRoundDate(
    league,
    fixtures.matches ?? [],
  );
  const resultDate = previousResultDate(results, displayRoundDate);
  const footnote = resultsFootnote(results, userCalendarToday());

  if (!resultDate) {
    return {
      kind: 'empty',
      message: '아직 반영된 경기 결과가 없습니다.',
    };
  }

  const roundMatches = sortMatches(
    league,
    results.matches
      .filter((m) => m.match_date === resultDate && isFinishedWithScore(m))
      .map((m) => mapMatch(league, m)),
  );

  if (roundMatches.length === 0) {
    return {
      kind: 'empty',
      message: '직전 라운드 결과를 찾을 수 없습니다.',
    };
  }

  return {
    kind: 'round',
    heading: `경기 결과 (${formatDisplayDate(resultDate)})`,
    matches: roundMatches,
    footnote,
  };
}

function sortMatches(league: LeagueConfig, matches: MatchInfo[]): MatchInfo[] {
  return [...matches].sort(
    (a, b) =>
      sortKeyForMatch(a.date, a.time, league.matchTimeZone) -
      sortKeyForMatch(b.date, b.time, league.matchTimeZone),
  );
}

function mergeTodayMatches(
  finished: MatchInfo[],
  scheduled: MatchInfo[],
): MatchInfo[] {
  const seen = new Set<string>();
  const merged: MatchInfo[] = [];
  for (const match of [...finished, ...scheduled]) {
    const key = `${match.homeTeam}|${match.awayTeam}|${match.date}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    merged.push(match);
  }
  return merged;
}

async function readCachedSnapshot(
  leagueId: LeagueId,
  force: boolean,
): Promise<LeagueSnapshot | null> {
  if (force) {
    return null;
  }
  const ttl = cacheTtlMs();
  const cached =
    getMemoryCache(leagueId, ttl) ?? (await getPersistedCache(leagueId, ttl));
  if (cached && hasApiKey() && isFallbackSnapshot(cached)) {
    return null;
  }
  return cached ? normalizeSnapshotMatchDay(cached) : null;
}

async function readStaleSnapshot(leagueId: LeagueId): Promise<LeagueSnapshot | null> {
  const stale =
    getStaleMemoryCache(leagueId) ?? (await getStalePersistedCache(leagueId));
  return stale ? normalizeSnapshotMatchDay(stale) : null;
}

async function fetchFootballChartsSnapshot(
  league: LeagueConfig,
): Promise<{ snapshot: LeagueSnapshot; callCount: number }> {
  const tableData = await fetchFootballChartsJson<TableResponse>(
    `/leagues/${league.apiCode}/table/?view=classic`,
  );
  const season = tableData.season;

  const seasonQs = `?season=${encodeURIComponent(season)}`;
  const [fixturesData, resultsRaw, teamsData, projectionData] = await Promise.all([
    fetchFootballChartsJson<FixturesResponse>(`/leagues/${league.apiCode}/fixtures/`),
    fetchFootballChartsJson<{
      season: string;
      season_state?: string;
      matches: RawResultMatch[];
    }>(`/leagues/${league.apiCode}/results/${seasonQs}`),
    fetchFootballChartsJson<TeamsResponse>(`/leagues/${league.apiCode}/teams/`),
    fetchFootballChartsJson<ProjectionPayload>(
      `/leagues/${league.apiCode}/projection/${seasonQs}`,
    ),
  ]);
  const resultsData = normalizeResultsResponse({
    ...resultsRaw,
    season_state: resultsRaw.season_state ?? tableData.season_state,
  });
  const directory = teamDirectory(teamsData);
  const callCount = 5;
  await setLeagueFixturesCache(league.id, fixturesData);
  await setLeagueProjectionCache(league.id, projectionData);

  const matchDay = buildMatchDay(league, resultsData, fixturesData);
  const recentResults = buildRecentResults(league, resultsData, fixturesData);

  const snapshot: LeagueSnapshot = {
    leagueName: league.title,
    season,
    seasonState: tableData.season_state,
    standings: tableData.table.map((row) => mapStandingRow(row, directory)),
    matchDay,
    recentResults,
    fetchedAt: new Date().toISOString(),
    dataSource: 'football-charts',
  };
  return { snapshot, callCount };
}

function bundledSnapshot(_league: LeagueConfig): LeagueSnapshot | null {
  return null;
}

async function fetchSnapshotWithFallback(
  league: LeagueConfig,
): Promise<LeagueSnapshot> {
  const keyPresent = hasApiKey();

  if (await canCallFootballCharts(keyPresent)) {
    try {
      const { snapshot, callCount } = await fetchFootballChartsSnapshot(league);
      await recordFootballChartsCalls(callCount, keyPresent);
      return snapshot;
    } catch (error) {
      const blocked =
        error instanceof ApiError && (error.status === 429 || error.status === 403);
      if (blocked) {
        const stale = await readStaleSnapshot(league.id);
        if (stale && !(hasApiKey() && isFallbackSnapshot(stale))) {
          return withCacheFlag(stale, true);
        }
      }
      if (!blocked) {
        throw error;
      }
    }
  }

  if (!hasApiKey() && supportsOpenFootFallback(league.id)) {
    return fetchOpenFootSnapshot(league);
  }

  const bundled = bundledSnapshot(league);
  if (bundled) {
    return bundled;
  }

  throw new Error(formatRateLimitError());
}

function withCacheFlag(data: LeagueSnapshot, fromCache: boolean): LeagueSnapshot {
  return fromCache ? { ...data, fromCache: true } : data;
}

function formatRateLimitError(): string {
  if (hasApiKey()) {
    return 'API 일일 요청 한도에 도달했습니다(429). 잠시 후 다시 시도하거나 캐시된 데이터를 사용하세요.';
  }
  return (
    'API 요청 한도 초과(429). 키 없이는 IP당 하루 25회입니다. ' +
    '.env에 EXPO_PUBLIC_FOOTBALL_CHARTS_API_KEY를 넣으면 하루 200회까지 가능합니다. ' +
    'https://www.football-charts.com/developers'
  );
}

export async function fetchLeagueSnapshot(
  league: LeagueConfig,
  options?: { force?: boolean },
): Promise<LeagueSnapshot> {
  const force = options?.force ?? false;

  const cached = await readCachedSnapshot(league.id, force);
  if (cached) {
    return withCacheFlag(cached, true);
  }

  const existing = inFlight.get(league.id);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    try {
      const fresh = await fetchSnapshotWithFallback(league);
      if (fresh.dataSource !== 'bundled') {
        await setPersistedCache(league.id, fresh);
      }
      return fresh;
    } catch (error) {
      const stale = await readStaleSnapshot(league.id);
      if (stale && !(hasApiKey() && isFallbackSnapshot(stale))) {
        return withCacheFlag(stale, true);
      }
      const bundled = !hasApiKey() ? bundledSnapshot(league) : null;
      if (bundled) {
        return bundled;
      }
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('데이터를 불러오지 못했습니다.');
    } finally {
      inFlight.delete(league.id);
    }
  })();

  inFlight.set(league.id, task);
  return task;
}

export { isFootballChartsKeyConfigured } from './config';