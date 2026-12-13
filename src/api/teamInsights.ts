import type { LeagueConfig } from '../constants/leagues';
import { formatApiScore } from '../utils/matchScore';
import { ApiError, fetchFootballChartsJson } from './footballCharts';
import {
  getLeagueFixturesCache,
  getLeagueProjectionCache,
  type FixturesPayload,
  type ProjectionPayload,
} from './leagueAuxCache';
import {
  getCachedMatchModel,
  hydrateTeamInsightsCache,
  setCachedMatchModel,
  setCachedTeamInsights,
} from './teamInsightsCache';
import { recordFootballChartsCalls } from './requestBudget';
import { isFootballChartsKeyConfigured } from './config';

export type TeamMatchLogRow = {
  date: string;
  time?: string;
  home: string;
  away: string;
  venue?: string;
  score?: string;
  ht?: string;
  outcome?: string;
  firstGoalMinute?: string;
  matchSlug?: string | null;
};

export type TeamSeasonStats = {
  matchesWithStats?: number;
  xgAvg?: number;
  xgAgainstAvg?: number;
  shotsAvg?: number;
  shotsOnTargetAvg?: number;
  possessionAvg?: number;
  cornersAvg?: number;
};

export type TeamProjectionSlice = {
  title: number;
  top4: number;
  bottom3: number;
  meanPts: number;
  p10Pts: number;
  p90Pts: number;
  ptsNow: number;
  played: number;
};

export type FixtureWithModel = {
  slug: string;
  homeTeam: string;
  awayTeam: string;
  matchDate: string;
  time?: string;
  status: string;
  predictions: MatchModelRaw | null;
};

export type MatchModelRaw = {
  home?: number;
  draw?: number;
  away?: number;
  bttsYes?: number;
  over25?: number;
  expectedHomeGoals?: number;
  expectedAwayGoals?: number;
};

export type TeamInsightsBundle = {
  teamName: string;
  teamSlug: string;
  season: string;
  logoUrl?: string;
  stats: TeamSeasonStats;
  matches: TeamMatchLogRow[];
  projection: TeamProjectionSlice | null;
  fixtures: FixtureWithModel[];
  championIsTableOnly: boolean;
  projectionRunDate?: string;
};

type TeamDetailResponse = {
  team: string;
  slug: string;
  season: string;
  logo_url?: string;
  stats?: {
    matches_with_stats?: number;
    xg_avg?: number;
    xg_against_avg?: number;
    shots_avg?: number;
    shots_on_target_avg?: number;
    possession_avg?: number;
    corners_avg?: number;
  };
  matches?: Array<{
    date: string;
    time?: string;
    home: string;
    away: string;
    venue?: string;
    score?: string;
    ht?: string;
    outcome?: string;
    first_goal_time?: string;
    match_slug?: string | null;
  }>;
};

type MatchDetailResponse = {
  match?: {
    slug?: string;
    home_team: string;
    away_team: string;
    match_date: string;
    time?: string;
    match_status?: string;
    home_score?: number;
    away_score?: number;
    ht_result?: string;
    model_predictions?: Record<string, { raw?: Record<string, number> }>;
  };
};

function parseModelRaw(raw?: Record<string, number>): MatchModelRaw | null {
  if (!raw) {
    return null;
  }
  return {
    home: raw.home,
    draw: raw.draw,
    away: raw.away,
    bttsYes: raw.btts_yes,
    over25: raw.over_2_5,
    expectedHomeGoals: raw.expected_home_goals,
    expectedAwayGoals: raw.expected_away_goals,
  };
}

function pickPredictionsBlock(
  model?: Record<string, { raw?: Record<string, number> }>,
): MatchModelRaw | null {
  if (!model) {
    return null;
  }
  const preferred =
    model.dc_v2?.raw ??
    model.dc_base?.raw ??
    Object.values(model).find((v) => v?.raw)?.raw;
  return parseModelRaw(preferred);
}

export function matchApiPath(slug: string): string {
  const parts = slug.split('/').filter(Boolean);
  if (parts.length < 3) {
    throw new Error('Invalid match slug');
  }
  const [country, competition, ...rest] = parts;
  const matchPart = rest.join('/');
  return `/matches/${encodeURIComponent(country)}/${encodeURIComponent(competition)}/${encodeURIComponent(matchPart)}/`;
}

function mapTeamStats(stats?: TeamDetailResponse['stats']): TeamSeasonStats {
  if (!stats) {
    return {};
  }
  return {
    matchesWithStats: stats.matches_with_stats,
    xgAvg: stats.xg_avg,
    xgAgainstAvg: stats.xg_against_avg,
    shotsAvg: stats.shots_avg,
    shotsOnTargetAvg: stats.shots_on_target_avg,
    possessionAvg: stats.possession_avg,
    cornersAvg: stats.corners_avg,
  };
}

function mapProjection(
  teams: ProjectionPayload['projection'],
  teamName: string,
): TeamProjectionSlice | null {
  const row = teams?.teams?.[teamName];
  if (!row) {
    return null;
  }
  return {
    title: row.title ?? 0,
    top4: row.top4 ?? 0,
    bottom3: row.bottom3 ?? 0,
    meanPts: row.mean_pts ?? 0,
    p10Pts: row.p10_pts ?? 0,
    p90Pts: row.p90_pts ?? 0,
    ptsNow: row.pts_now ?? 0,
    played: row.played ?? 0,
  };
}

function fixturesForTeam(
  fixtures: FixturesPayload,
  teamName: string,
): FixtureWithModel[] {
  return (fixtures.matches ?? [])
    .filter(
      (m) =>
        m.slug &&
        (m.home_team === teamName || m.away_team === teamName),
    )
    .map((m) => ({
      slug: m.slug!,
      homeTeam: m.home_team,
      awayTeam: m.away_team,
      matchDate: m.match_date,
      time: m.time,
      status: m.status,
      predictions: pickPredictionsBlock(m.model_predictions),
    }))
    .sort((a, b) =>
      `${a.matchDate}${a.time ?? ''}`.localeCompare(
        `${b.matchDate}${b.time ?? ''}`,
      ),
    );
}

function buildTeamInsightsBundle(
  teamDetail: TeamDetailResponse,
  teamName: string,
  teamSlug: string,
  season: string,
  projectionRaw: ProjectionPayload,
  fixturesRaw: FixturesPayload,
): TeamInsightsBundle {

  const matches: TeamMatchLogRow[] = (teamDetail.matches ?? []).map((m) => ({
    date: m.date,
    time: m.time,
    home: m.home,
    away: m.away,
    venue: m.venue,
    score: m.score,
    ht: m.ht,
    outcome: m.outcome,
    firstGoalMinute: m.first_goal_time,
    matchSlug: m.match_slug,
  }));

  return {
    teamName: teamDetail.team ?? teamName,
    teamSlug: teamDetail.slug ?? teamSlug,
    season: teamDetail.season ?? season,
    logoUrl: teamDetail.logo_url,
    stats: mapTeamStats(teamDetail.stats),
    matches: [...matches].sort((a, b) => b.date.localeCompare(a.date)),
    projection: mapProjection(projectionRaw.projection, teamName),
    fixtures: fixturesForTeam(fixturesRaw, teamName),
    championIsTableOnly: projectionRaw.table_crowns_champion !== false,
    projectionRunDate: projectionRaw.projection?.run_date,
  };
}

export async function fetchTeamInsights(
  league: LeagueConfig,
  teamName: string,
  teamSlug: string,
  season: string,
): Promise<TeamInsightsBundle> {
  if (!isFootballChartsKeyConfigured()) {
    throw new ApiError('Football-Charts API 키가 필요합니다.', 401);
  }

  const cached = await hydrateTeamInsightsCache(league.id, teamSlug, season);
  if (cached) {
    return cached;
  }

  const seasonQs = season
    ? `?season=${encodeURIComponent(season)}`
    : '';
  const teamPath = `/leagues/${league.apiCode}/teams/${encodeURIComponent(teamSlug)}/`;

  let projectionRaw =
    (await getLeagueProjectionCache(league.id)) ?? ({} as ProjectionPayload);
  let fixturesRaw =
    (await getLeagueFixturesCache(league.id)) ?? ({} as FixturesPayload);

  const teamDetail = await fetchFootballChartsJson<TeamDetailResponse>(
    `${teamPath}${seasonQs}`,
  );
  let callCount = 1;

  if (!projectionRaw.projection) {
    projectionRaw = await fetchFootballChartsJson<ProjectionPayload>(
      `/leagues/${league.apiCode}/projection/${seasonQs}`,
    );
    callCount += 1;
  }
  if (!fixturesRaw.matches?.length) {
    fixturesRaw = await fetchFootballChartsJson<FixturesPayload>(
      `/leagues/${league.apiCode}/fixtures/`,
    );
    callCount += 1;
  }

  await recordFootballChartsCalls(callCount, true);

  const bundle = buildTeamInsightsBundle(
    teamDetail,
    teamName,
    teamSlug,
    season,
    projectionRaw,
    fixturesRaw,
  );
  await setCachedTeamInsights(league.id, teamSlug, season, bundle);
  return bundle;
}

export async function fetchMatchModel(slug: string): Promise<{
  slug: string;
  homeTeam: string;
  awayTeam: string;
  matchDate: string;
  status: string;
  kickoffTime?: string;
  score?: string;
  ht?: string;
  predictions: MatchModelRaw | null;
}> {
  const cached = getCachedMatchModel(slug);
  if (cached) {
    return cached;
  }

  const data = await fetchFootballChartsJson<MatchDetailResponse>(
    matchApiPath(slug),
  );
  await recordFootballChartsCalls(1, true);
  const m = data.match;
  if (!m) {
    throw new ApiError('경기 데이터가 없습니다.', 404);
  }
  const entry = {
    slug: m.slug ?? slug,
    homeTeam: m.home_team,
    awayTeam: m.away_team,
    matchDate: m.match_date,
    status: m.match_status ?? 'unknown',
    kickoffTime: m.time,
    score: formatApiScore(m.home_score, m.away_score),
    ht: m.ht_result,
    predictions: pickPredictionsBlock(m.model_predictions),
  };
  setCachedMatchModel(slug, entry);
  return entry;
}