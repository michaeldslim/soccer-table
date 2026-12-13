import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { MatchScheduleResultsCard } from '../components/MatchScheduleResultsCard';
import { Screen } from '../components/Screen';
import { StandingsTable } from '../components/StandingsTable';
import { TeamDetailModal } from '../components/TeamDetailModal';
import type { TableRow } from '../api/types';
import { StatePanel } from '../components/StatePanel';
import { FOOTBALL_CHARTS_ATTRIBUTION } from '../constants/leagues';
import type { LeagueConfig } from '../constants/leagues';
import { useLeagueData } from '../hooks/useLeagueData';
import { colors } from '../theme/colors';
import { formatSeasonLine } from '../utils/seasonLabel';

type Props = {
  league: LeagueConfig;
};

export function LeagueScreen({ league }: Props) {
  const { state, reload, apiKeyConfigured } = useLeagueData(league);
  const [selectedTeam, setSelectedTeam] = useState<TableRow | null>(null);

  if (state.status !== 'ready') {
    return (
      <Screen>
        <StatePanel
          loading={state.status === 'loading'}
          error={state.status === 'error' ? state.message : undefined}
          onRetry={() => void reload()}
        />
        {!apiKeyConfigured && state.status === 'error' ? (
          <Text style={styles.keyHint}>
            API 키가 앱에 로드되지 않았습니다. .env 설정 후 `npm start -- --clear` 로
            재시작하세요.
          </Text>
        ) : null}
      </Screen>
    );
  }

  const { data } = state;

  return (
    <Screen padBottom={false}>
      <StandingsTable
        leagueId={league.id}
        rows={data.standings}
        onTeamPress={setSelectedTeam}
        header={
          <>
            {data.fromCache ? (
              <Text style={styles.cacheBanner}>
                저장된 데이터입니다. API 한도(429)가 풀리면 새로 받습니다.
              </Text>
            ) : null}
            <Text style={styles.leagueName}>{data.leagueName}</Text>
            <Text style={styles.season}>
              {formatSeasonLine(data.season, data.seasonState)}
            </Text>
            <MatchScheduleResultsCard
              matchDay={data.matchDay}
              recentResults={data.recentResults}
            />
          </>
        }
        listFooter={
          <Text style={styles.attribution}>
            {FOOTBALL_CHARTS_ATTRIBUTION.text} · {FOOTBALL_CHARTS_ATTRIBUTION.url}
          </Text>
        }
      />
      <TeamDetailModal
        visible={selectedTeam !== null}
        league={league}
        team={selectedTeam}
        season={data.season}
        dataSource={data.dataSource}
        onClose={() => setSelectedTeam(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cacheBanner: {
    color: colors.gold,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  leagueName: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    paddingTop: 12,
    paddingBottom: 4,
  },
  season: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: 4,
  },
  keyHint: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
    lineHeight: 18,
  },
  attribution: {
    color: colors.textMuted,
    fontSize: 10,
    textAlign: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
});