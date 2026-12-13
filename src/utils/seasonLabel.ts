function normalizeSeasonState(state: string): string {
  return state.trim().toLowerCase().replace(/-/g, '_');
}

/** API season_state → 화면에 쓸 짧은 문구 (일반 진행 중이면 생략) */
export function seasonStateLabel(seasonState?: string): string | undefined {
  if (!seasonState?.trim()) {
    return undefined;
  }

  switch (normalizeSeasonState(seasonState)) {
    case 'in_season':
      return undefined;
    case 'complete':
    case 'completed':
      return '시즌 종료';
    case 'pre_season':
    case 'preseason':
      return '프리시즌';
    case 'off_season':
    case 'offseason':
      return '비시즌';
    default:
      return undefined;
  }
}

export function formatSeasonLine(season: string, seasonState?: string): string {
  const stateLabel = seasonStateLabel(seasonState);
  return stateLabel ? `${season} · ${stateLabel}` : season;
}