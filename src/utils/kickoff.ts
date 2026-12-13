import { calendarDateInTimeZone } from './matchDay';

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function readZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);

  return {
    year: num('year'),
    month: num('month'),
    day: num('day'),
    hour: num('hour'),
    minute: num('minute'),
  };
}

/** API match_date + time 을 리그 타임존의 벽시계로 해석한 UTC 시각 */
export function leagueWallClockToUtc(
  matchDate: string,
  time: string | undefined,
  leagueTimeZone: string,
): Date | null {
  const hm = (time ?? '15:00').slice(0, 5);
  const [y, m, d] = matchDate.split('-').map(Number);
  const [hh, mm] = hm.split(':').map(Number);
  if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) {
    return null;
  }

  let utcMs = Date.UTC(y, m - 1, d, hh, mm, 0);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const zoned = readZonedParts(new Date(utcMs), leagueTimeZone);
    const desired = Date.UTC(y, m - 1, d, hh, mm);
    const actual = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute);
    const delta = desired - actual;
    if (delta === 0) {
      return new Date(utcMs);
    }
    utcMs += delta;
  }

  return new Date(utcMs);
}

export function formatKickoffForDevice(
  matchDate: string,
  time: string | undefined,
  leagueTimeZone: string,
): string | undefined {
  const instant = leagueWallClockToUtc(matchDate, time, leagueTimeZone);
  if (!instant) {
    return time ? time.slice(0, 5) : undefined;
  }

  const deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Intl.DateTimeFormat(undefined, {
    timeZone: deviceTz,
    hour: 'numeric',
    minute: '2-digit',
  }).format(instant);
}

export function sortKeyForMatch(
  matchDate: string,
  time: string | undefined,
  leagueTimeZone: string,
): number {
  const instant = leagueWallClockToUtc(matchDate, time, leagueTimeZone);
  return instant?.getTime() ?? Date.parse(`${matchDate}T${(time ?? '00:00').slice(0, 5)}`);
}