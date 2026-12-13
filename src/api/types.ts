export type TableRow = {
  position: number;
  team: string;
  teamSlug?: string;
  logoUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form?: string;
};

export type MatchInfo = {
  homeTeam: string;
  awayTeam: string;
  date: string;
  /** 리그 현지 시각 (API) */
  time?: string;
  /** 기기 타임존 킥오프 표시 */
  localTime?: string;
  status: 'scheduled' | 'finished' | 'live' | string;
  homeScore?: number;
  awayScore?: number;
};

export type MatchDaySummary =
  | { kind: 'today'; heading: string; matches: MatchInfo[]; footnote?: string }
  | { kind: 'next'; heading: string; matches: MatchInfo[]; message: string }
  | { kind: 'offseason'; message: string };

export type RecentResultsSummary =
  | { kind: 'round'; heading: string; matches: MatchInfo[]; footnote?: string }
  | { kind: 'empty'; message: string };

export type LeagueSnapshot = {
  leagueName: string;
  season: string;
  seasonState?: string;
  standings: TableRow[];
  matchDay: MatchDaySummary;
  recentResults: RecentResultsSummary;
  fetchedAt: string;
  fromCache?: boolean;
  dataSource?: 'football-charts' | 'openfoot' | 'bundled';
};