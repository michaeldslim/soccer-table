import type { LeagueConfig } from '../constants/leagues';

function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** YYYY-MM-DD — Android에서 en-CA 형식이 깨지는 경우 방지 */
export function calendarDateInTimeZone(timeZone: string, date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (year && month && day) {
    return `${year}-${month}-${day}`;
  }

  return calendarDateInTimeZone('UTC', date);
}

export function getLeagueTimeZone(league: LeagueConfig): string {
  return league.matchTimeZone;
}

export function userCalendarToday(): string {
  return calendarDateInTimeZone(deviceTimeZone());
}

export function leagueCalendarToday(league: LeagueConfig): string {
  return calendarDateInTimeZone(getLeagueTimeZone(league));
}

type MatchDateParts = {
  match_date: string;
  kickoff_utc?: string;
};

export function isActiveMatchDay(
  league: LeagueConfig,
  match: MatchDateParts,
): boolean {
  const userToday = userCalendarToday();
  const leagueToday = leagueCalendarToday(league);

  if (match.match_date === userToday || match.match_date === leagueToday) {
    return true;
  }

  if (match.kickoff_utc) {
    const kick = new Date(match.kickoff_utc);
    if (Number.isNaN(kick.getTime())) {
      return false;
    }
    const kickUser = calendarDateInTimeZone(deviceTimeZone(), kick);
    const kickLeague = calendarDateInTimeZone(getLeagueTimeZone(league), kick);
    return kickUser === userToday || kickLeague === leagueToday;
  }

  return false;
}

/** 표시할 라운드 날짜: 리그·사용자 오늘 또는 가장 가까운 예정일 */
export function resolveDisplayRoundDate(
  league: LeagueConfig,
  fixtures: Array<{ match_date: string; status?: string }>,
): string {
  const userToday = userCalendarToday();
  const leagueToday = leagueCalendarToday(league);
  const dates = [...new Set(fixtures.map((f) => f.match_date))].sort();

  if (fixtures.some((f) => f.match_date === leagueToday)) {
    return leagueToday;
  }
  if (fixtures.some((f) => f.match_date === userToday)) {
    return userToday;
  }

  const upcoming = dates.filter(
    (d) => d >= userToday || d >= leagueToday,
  );
  if (upcoming.length > 0) {
    return upcoming[0];
  }

  return dates[dates.length - 1] ?? userToday;
}