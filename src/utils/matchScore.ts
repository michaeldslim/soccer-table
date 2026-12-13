/** "3:1", "3 - 1" 등 → [홈, 원정] */
export function parseScorePair(score: string): [number, number] | null {
  const normalized = score.trim().replace(/\s+/g, '').replace(/-/g, ':');
  if (/null/i.test(normalized)) {
    return null;
  }
  const parts = normalized.split(':');
  if (parts.length !== 2) {
    return null;
  }
  const home = Number(parts[0]);
  const away = Number(parts[1]);
  if (Number.isNaN(home) || Number.isNaN(away)) {
    return null;
  }
  return [home, away];
}

export function formatScorePair(home: number, away: number): string {
  return `${home} - ${away}`;
}

export function formatApiScore(
  homeScore?: number | null,
  awayScore?: number | null,
): string | undefined {
  if (
    homeScore == null ||
    awayScore == null ||
    typeof homeScore !== 'number' ||
    typeof awayScore !== 'number'
  ) {
    return undefined;
  }
  return formatScorePair(homeScore, awayScore);
}

export function isDisplayableScore(score?: string): boolean {
  if (!score?.trim()) {
    return false;
  }
  if (score === '예정' || /null/i.test(score)) {
    return false;
  }
  return parseScorePair(score) !== null;
}

export function formatLogScoreDisplay(score: string): string {
  const pair = parseScorePair(score);
  if (!pair) {
    return score;
  }
  return formatScorePair(pair[0], pair[1]);
}

export function secondHalfScoreDisplay(
  fullTime: string,
  halfTime: string,
): string | undefined {
  const ft = parseScorePair(fullTime);
  const ht = parseScorePair(halfTime);
  if (!ft || !ht) {
    return undefined;
  }
  const h2h = ft[0] - ht[0];
  const h2a = ft[1] - ht[1];
  if (h2h < 0 || h2a < 0) {
    return undefined;
  }
  return formatScorePair(h2h, h2a);
}

export function isScheduledMatchStatus(status?: string): boolean {
  if (!status) {
    return false;
  }
  const s = status.toLowerCase();
  return s === 'scheduled' || s === 'timed' || s === 'not_started';
}

export function formatKickoffLabel(time?: string): string | undefined {
  if (!time?.trim()) {
    return undefined;
  }
  return time.length >= 5 ? time.slice(0, 5) : time;
}