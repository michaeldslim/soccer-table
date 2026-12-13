export type LeagueId = 'epl' | 'kleague1';

export type LeagueConfig = {
  id: LeagueId;
  title: string;
  shortTitle: string;
  apiCode: string;
  seasonFormat: 'european' | 'calendar';
  /** standings/fixtures 기준 타임존 (API match_date는 주로 이쪽 달력) */
  matchTimeZone: string;
};

export const LEAGUES: LeagueConfig[] = [
  {
    id: 'epl',
    title: 'Premier League',
    shortTitle: 'EPL',
    apiCode: 'premier',
    seasonFormat: 'european',
    matchTimeZone: 'Europe/London',
  },
  {
    id: 'kleague1',
    title: 'K League 1',
    shortTitle: 'K 리그 1',
    apiCode: 'korea1',
    seasonFormat: 'calendar',
    matchTimeZone: 'Asia/Seoul',
  },
];

export const FOOTBALL_CHARTS_ATTRIBUTION = {
  text: 'Data from Football-Charts.com',
  url: 'https://www.football-charts.com/',
};