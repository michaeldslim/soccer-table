import type { LeagueConfig } from '../constants/leagues';
import type { LeagueId } from '../constants/leagues';
import type {
  LeagueSnapshot,
  MatchDaySummary,
  MatchInfo,
  RecentResultsSummary,
  TableRow,
} from './types';

const BASE = 'https://openfootapi.com/v1';
const DEMO_KEY = 'of_demo_openfootapi_docs';

const COMPETITION: Partial<Record<LeagueId, string>> = {
  epl: 'comp_premier_league_eng',
  kleague1: 'comp_k_league_1_kor',
};

type StandingsPayload = {
  data: {
    season: string;
    table: Array<{
      position: number;
      team: { name: string };
      total: {
        played: number;
        won: number;
        drawn: number;
        lost: number;
        goalsFor: number;
        goalsAgainst: number;
        goalDifference: number;
        points: number;
      };
      form?: string[];
    }>;
  };
};

type MatchesPayload = {
  data: Array<{
    kickoffAt: string;
    status: string;
    homeTeam: { name: string };
    awayTeam: { name: string };
    score?: { home?: number; away?: number };
  }>;
};

export function supportsOpenFootFallback(leagueId: LeagueId): boolean {
  return Boolean(COMPETITION[leagueId]);
}

async function fetchOpenFoot<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${DEMO_KEY}`,
    },
  });
  if (!response.ok) {
    throw new Error(`OpenFoot ${response.status}`);
  }
  return response.json() as Promise<T>;
}

function kickoffParts(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { date: `${y}-${m}-${day}`, time: `${hh}:${mm}` };
}

function todayLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildMatchDay(matches: MatchesPayload['data']): MatchDaySummary {
  const today = todayLocal();

  const todayMatches: MatchInfo[] = matches
    .filter((m) => kickoffParts(m.kickoffAt).date === today)
    .map((m) => {
      const { date, time } = kickoffParts(m.kickoffAt);
      const finished = m.status === 'finished' || m.status === 'played';
      return {
        homeTeam: m.homeTeam.name,
        awayTeam: m.awayTeam.name,
        date,
        time,
        status: m.status,
        homeScore: finished ? m.score?.home : undefined,
        awayScore: finished ? m.score?.away : undefined,
      };
    });

  if (todayMatches.length > 0) {
    return { kind: 'today', heading: '오늘의 경기', matches: todayMatches };
  }

  const upcoming = matches
    .filter((m) => m.status === 'scheduled' || m.status === 'timed')
    .map((m) => ({ m, ...kickoffParts(m.kickoffAt) }))
    .filter((x) => x.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  if (upcoming.length > 0) {
    const nextDate = upcoming[0].date;
    const nextRound = upcoming
      .filter((x) => x.date === nextDate)
      .map(({ m, date, time }) => ({
        homeTeam: m.homeTeam.name,
        awayTeam: m.awayTeam.name,
        date,
        time,
        status: m.status,
      }));
    return {
      kind: 'next',
      heading: `${nextDate} 일정`,
      matches: nextRound,
      message: '선택한 날짜 기준 진행·종료된 경기가 없습니다. (보조 데이터)',
    };
  }

  return {
    kind: 'offseason',
    message: '예정된 경기 정보를 찾을 수 없습니다. (보조 데이터)',
  };
}

function buildRecentResults(matches: MatchesPayload['data']): RecentResultsSummary {
  const today = todayLocal();

  const finished: MatchInfo[] = matches
    .filter(
      (m) =>
        (m.status === 'finished' || m.status === 'played') &&
        m.score?.home !== undefined &&
        m.score?.away !== undefined,
    )
    .map((m) => {
      const { date, time } = kickoffParts(m.kickoffAt);
      return {
        homeTeam: m.homeTeam.name,
        awayTeam: m.awayTeam.name,
        date,
        time,
        status: m.status,
        homeScore: m.score!.home,
        awayScore: m.score!.away,
      };
    });

  if (finished.length === 0) {
    return {
      kind: 'empty',
      message: '아직 반영된 경기 결과가 없습니다. (보조 데이터)',
    };
  }

  const datesBeforeToday = [...new Set(finished.map((m) => m.date))]
    .filter((d) => d < today)
    .sort();
  const resultDate =
    datesBeforeToday.at(-1) ??
  [...new Set(finished.map((m) => m.date))].sort().at(-1);

  if (!resultDate) {
    return {
      kind: 'empty',
      message: '직전 라운드 결과를 찾을 수 없습니다. (보조 데이터)',
    };
  }

  const roundMatches = finished
    .filter((m) => m.date === resultDate)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  return {
    kind: 'round',
    heading: `${resultDate} 결과`,
    matches: roundMatches,
  };
}

function mapTable(rows: StandingsPayload['data']['table']): TableRow[] {
  return rows.map((row) => ({
    position: row.position,
    team: row.team.name,
    played: row.total.played,
    won: row.total.won,
    drawn: row.total.drawn,
    lost: row.total.lost,
    goalsFor: row.total.goalsFor,
    goalsAgainst: row.total.goalsAgainst,
    goalDifference: row.total.goalDifference,
    points: row.total.points,
    form: row.form?.join(''),
  }));
}

function seasonParam(league: LeagueConfig): string {
  if (league.seasonFormat === 'calendar') {
    return String(new Date().getFullYear());
  }
  const y = new Date().getFullYear();
  return `${y}/${String(y + 1).slice(-2)}`;
}

export async function fetchOpenFootSnapshot(
  league: LeagueConfig,
): Promise<LeagueSnapshot> {
  const competition = COMPETITION[league.id];
  if (!competition) {
    throw new Error('OpenFoot fallback unavailable for this league');
  }

  const season = seasonParam(league);

  const [standings, matches] = await Promise.all([
    fetchOpenFoot<StandingsPayload>(
      `/standings?competition=${encodeURIComponent(competition)}&season=${encodeURIComponent(season)}`,
    ),
    fetchOpenFoot<MatchesPayload>(
      `/matches?competition=${encodeURIComponent(competition)}&limit=40`,
    ),
  ]);

  return {
    leagueName: league.title,
    season: standings.data.season,
    standings: mapTable(standings.data.table),
    matchDay: buildMatchDay(matches.data),
    recentResults: buildRecentResults(matches.data),
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    dataSource: 'openfoot',
  };
}