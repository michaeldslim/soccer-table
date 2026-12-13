export function formatPercent(rate: number, digits = 1): string {
  if (!Number.isFinite(rate)) {
    return '—';
  }
  return `${(rate * 100).toFixed(digits)}%`;
}