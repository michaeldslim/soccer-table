import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  normalizeMatchDay,
  normalizeRecentResults,
} from '../api/normalizeMatchDay';
import type {
  MatchDaySummary,
  MatchInfo,
  RecentResultsSummary,
} from '../api/types';
import { colors } from '../theme/colors';

type Tab = 'schedule' | 'results';

type Props = {
  matchDay: MatchDaySummary;
  recentResults: RecentResultsSummary;
};

function MatchRow({
  match,
  variant,
}: {
  match: MatchInfo;
  variant: 'schedule' | 'results';
}) {
  const hasScore =
    match.homeScore !== undefined && match.awayScore !== undefined;
  const timeLabel =
    variant === 'results' || hasScore
      ? `${match.homeScore ?? '-'} - ${match.awayScore ?? '-'}`
      : (match.localTime ?? match.time ?? '예정');

  return (
    <View style={styles.row}>
      <Text
        style={[styles.time, variant === 'results' && styles.score]}
        numberOfLines={1}
      >
        {timeLabel}
      </Text>
      <Text style={styles.team} numberOfLines={1}>
        {match.homeTeam}
      </Text>
      <Text style={styles.vs}>vs</Text>
      <Text style={[styles.team, styles.teamRight]} numberOfLines={1}>
        {match.awayTeam}
      </Text>
    </View>
  );
}

function TabBar({
  active,
  onChange,
}: {
  active: Tab;
  onChange: (tab: Tab) => void;
}) {
  return (
    <View style={styles.tabBar}>
      {(
        [
          { id: 'results' as const, label: '경기 결과' },
          { id: 'schedule' as const, label: '경기 일정' },
        ] as const
      ).map((tab) => {
        const selected = active === tab.id;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onChange(tab.id)}
            style={[styles.tab, selected && styles.tabSelected]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SchedulePanel({ summary }: { summary: MatchDaySummary }) {
  const day = normalizeMatchDay(summary);

  if (day.kind === 'today' || day.kind === 'next') {
    return (
      <>
        <Text style={styles.panelTitle}>{day.heading}</Text>
        {'message' in day && day.message ? (
          <Text style={styles.message}>{day.message}</Text>
        ) : null}
        {day.matches.length === 0 ? (
          <Text style={styles.message}>표시할 일정이 없습니다.</Text>
        ) : (
          day.matches.map((match) => (
            <MatchRow
              key={`${match.date}-${match.homeTeam}-${match.awayTeam}-${match.time}`}
              match={match}
              variant="schedule"
            />
          ))
        )}
        {day.kind === 'today' && day.footnote ? (
          <Text style={styles.footnote}>{day.footnote}</Text>
        ) : null}
      </>
    );
  }

  return (
    <>
      <Text style={styles.panelTitle}>경기 일정</Text>
      <Text style={styles.message}>{day.message}</Text>
    </>
  );
}

function ResultsPanel({ summary }: { summary: RecentResultsSummary }) {
  const results = normalizeRecentResults(summary);

  if (results.kind === 'empty') {
    return (
      <>
        <Text style={styles.panelTitle}>경기 결과</Text>
        <Text style={styles.message}>{results.message}</Text>
      </>
    );
  }

  return (
    <>
      <Text style={styles.panelTitle}>{results.heading}</Text>
      {results.matches.map((match) => (
        <MatchRow
          key={`${match.date}-${match.homeTeam}-${match.awayTeam}-${match.time}`}
          match={match}
          variant="results"
        />
      ))}
      {results.footnote ? (
        <Text style={styles.footnote}>{results.footnote}</Text>
      ) : null}
    </>
  );
}

export function MatchScheduleResultsCard({ matchDay, recentResults }: Props) {
  const [tab, setTab] = useState<Tab>('results');

  return (
    <View style={styles.card}>
      <TabBar active={tab} onChange={setTab} />
      <View style={styles.panel}>
        {tab === 'schedule' ? (
          <SchedulePanel summary={matchDay} />
        ) : (
          <ResultsPanel summary={recentResults} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
  },
  tabSelected: {
    backgroundColor: colors.accentDark,
  },
  tabLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  tabLabelSelected: {
    color: colors.text,
  },
  panel: {
    paddingHorizontal: 4,
  },
  panelTitle: {
    color: colors.gold,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  message: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: 10,
    lineHeight: 18,
  },
  footnote: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 6,
    lineHeight: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  time: {
    width: 68,
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  score: {
    color: colors.text,
  },
  team: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  teamRight: {
    textAlign: 'right',
  },
  vs: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    width: 22,
    textAlign: 'center',
  },
});