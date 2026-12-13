import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  fetchMatchModel,
  fetchTeamInsights,
  type FixtureWithModel,
  type MatchModelRaw,
  type TeamInsightsBundle,
  type TeamMatchLogRow,
} from '../api/teamInsights';
import type { LeagueConfig } from '../constants/leagues';
import type { TableRow } from '../api/types';
import { colors } from '../theme/colors';
import { formatPercent } from '../utils/formatPercent';
import {
  formatKickoffLabel,
  formatLogScoreDisplay,
  isDisplayableScore,
  isScheduledMatchStatus,
  secondHalfScoreDisplay,
} from '../utils/matchScore';
import { TeamLogo } from './TeamLogo';

type Tab = 'team' | 'projection' | 'match';

type Props = {
  visible: boolean;
  league: LeagueConfig;
  team: TableRow | null;
  season: string;
  dataSource?: string;
  onClose: () => void;
};

function TabBar({
  active,
  onChange,
}: {
  active: Tab;
  onChange: (tab: Tab) => void;
}) {
  const tabs: { id: Tab; label: string }[] = [
    { id: 'team', label: '팀·경기 로그' },
    { id: 'projection', label: '시즌 전망' },
    { id: 'match', label: '경기 모델' },
  ];

  return (
    <View style={styles.tabBar}>
      {tabs.map((tab) => {
        const selected = active === tab.id;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onChange(tab.id)}
            style={[styles.tab, selected && styles.tabSelected]}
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

function MetricCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, accent ? { color: accent } : null]}>
        {value}
      </Text>
    </View>
  );
}

function ModelBlock({
  title,
  score,
  ht,
  outcome,
  status,
  kickoffTime,
  firstGoalMinute,
  predictions,
}: {
  title: string;
  score?: string;
  ht?: string;
  outcome?: string;
  status?: string;
  kickoffTime?: string;
  firstGoalMinute?: string;
  predictions: MatchModelRaw | null;
}) {
  const scheduled = isScheduledMatchStatus(status) || !isDisplayableScore(score);
  const fullTime = isDisplayableScore(score)
    ? formatLogScoreDisplay(score!)
    : undefined;
  const halfTime = ht && isDisplayableScore(ht) ? formatLogScoreDisplay(ht) : undefined;
  const secondHalf =
    score && ht ? secondHalfScoreDisplay(score, ht) : undefined;
  const kickoff = formatKickoffLabel(kickoffTime);

  if (!predictions && !fullTime && scheduled && !kickoff) {
    return (
      <View style={styles.panelBlock}>
        <Text style={styles.blockTitle}>{title}</Text>
        <Text style={styles.muted}>이 경기에 대한 모델 확률이 없습니다.</Text>
      </View>
    );
  }

  const rows = predictions
    ? [
        { label: '홈 승', value: predictions.home },
        { label: '무승부', value: predictions.draw },
        { label: '원정 승', value: predictions.away },
        { label: '오버 2.5', value: predictions.over25 },
        { label: '양팀 득점', value: predictions.bttsYes },
      ].filter((r) => r.value !== undefined)
    : [];

  return (
    <View style={styles.panelBlock}>
      <Text style={styles.blockTitle}>{title}</Text>
      {scheduled ? (
        <View style={styles.scoreBlock}>
          <Text style={styles.scheduledBadge}>예정 경기</Text>
          {kickoff ? (
            <Text style={styles.scoreMeta}>킥오프 {kickoff} (UTC)</Text>
          ) : (
            <Text style={styles.scoreMeta}>아직 스코어가 없습니다.</Text>
          )}
        </View>
      ) : fullTime ? (
        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>최종</Text>
          <Text style={styles.scoreLine}>{fullTime}</Text>
          {halfTime ? (
            <Text style={styles.scoreMeta}>전반 {halfTime}</Text>
          ) : null}
          {secondHalf ? (
            <Text style={styles.scoreMeta}>후반 {secondHalf}</Text>
          ) : null}
          {firstGoalMinute ? (
            <Text style={styles.scoreMeta}>첫 골 {firstGoalMinute}′</Text>
          ) : null}
          {outcome ? <Text style={styles.scoreMeta}>기록 {outcome}</Text> : null}
        </View>
      ) : null}
      {rows.length > 0 ? (
      <View style={styles.metricGrid}>
        {rows.map((row) => (
          <MetricCard
            key={row.label}
            label={row.label}
            value={formatPercent(row.value!)}
          />
        ))}
      </View>
      ) : null}
      {predictions &&
      predictions.expectedHomeGoals !== undefined &&
      predictions.expectedAwayGoals !== undefined ? (
        <Text style={styles.muted}>
          기대 득점 {predictions.expectedHomeGoals.toFixed(2)} –{' '}
          {predictions.expectedAwayGoals.toFixed(2)}
        </Text>
      ) : null}
    </View>
  );
}

function MatchLogRow({
  row,
  onSelectFixture,
}: {
  row: TeamMatchLogRow;
  onSelectFixture: (slug: string | undefined, row: TeamMatchLogRow) => void;
}) {
  const venue =
    row.venue === 'H' ? '홈' : row.venue === 'A' ? '원정' : row.venue;
  const result = row.score ?? '예정';

  return (
    <Pressable
      style={styles.logRow}
      onPress={() => onSelectFixture(row.matchSlug ?? undefined, row)}
    >
      <Text style={styles.logDate}>{row.date}</Text>
      <View style={styles.logBody}>
        <Text style={styles.logTeams} numberOfLines={1}>
          {row.home} vs {row.away}
        </Text>
        <Text style={styles.logMeta}>
          {venue ? `${venue} · ` : ''}
          {result}
          {row.outcome ? ` · ${row.outcome}` : ''}
        </Text>
      </View>
      <Text style={styles.logChevron}>›</Text>
    </Pressable>
  );
}

function resolveFixtureSlug(
  bundle: TeamInsightsBundle,
  row: TeamMatchLogRow,
): string | undefined {
  if (row.matchSlug) {
    return row.matchSlug;
  }
  return bundle.fixtures.find(
    (f) =>
      f.matchDate === row.date &&
      f.homeTeam === row.home &&
      f.awayTeam === row.away,
  )?.slug;
}

function findLogMatch(
  bundle: TeamInsightsBundle | null,
  home: string,
  away: string,
  date: string,
): TeamMatchLogRow | undefined {
  return bundle?.matches.find(
    (m) => m.date === date && m.home === home && m.away === away,
  );
}

export function TeamDetailModal({
  visible,
  league,
  team,
  season,
  dataSource,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('team');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bundle, setBundle] = useState<TeamInsightsBundle | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [selectedLogRow, setSelectedLogRow] = useState<TeamMatchLogRow | null>(
    null,
  );
  const [matchDetail, setMatchDetail] = useState<{
    title: string;
    predictions: MatchModelRaw | null;
    score?: string;
    ht?: string;
    outcome?: string;
    status?: string;
    kickoffTime?: string;
    firstGoalMinute?: string;
  } | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);

  const loadInsights = useCallback(async () => {
    if (!team?.teamSlug) {
      setError('팀 slug 정보가 없습니다. 리그 데이터를 다시 불러와 주세요.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTeamInsights(
        league,
        team.team,
        team.teamSlug,
        season,
      );
      setBundle(data);
      const defaultFixture =
        data.fixtures.find((f) => f.status === 'scheduled') ?? data.fixtures[0];
      setSelectedSlug(defaultFixture?.slug ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '팀 정보를 불러오지 못했습니다.');
      setBundle(null);
    } finally {
      setLoading(false);
    }
  }, [league, season, team]);

  useEffect(() => {
    if (!visible || !team) {
      return;
    }
    if (dataSource && dataSource !== 'football-charts') {
      setError('팀 상세는 Football-Charts 데이터에서만 볼 수 있습니다.');
      setBundle(null);
      return;
    }
    setTab('team');
    setSelectedLogRow(null);
    setSelectedSlug(null);
    void loadInsights();
  }, [visible, team, dataSource, loadInsights]);

  useEffect(() => {
    if (!visible || !selectedSlug) {
      setMatchDetail(null);
      return;
    }
    let cancelled = false;
    setMatchLoading(true);
    void fetchMatchModel(selectedSlug)
      .then((m) => {
        if (cancelled) {
          return;
        }
        const log =
          selectedLogRow ??
          findLogMatch(bundle, m.homeTeam, m.awayTeam, m.matchDate);
        const fixture = bundle?.fixtures.find((f) => f.slug === selectedSlug);
        setMatchDetail({
          title: `${m.matchDate} · ${m.homeTeam} vs ${m.awayTeam}`,
          predictions: m.predictions,
          score: m.score ?? log?.score,
          ht: m.ht ?? log?.ht,
          outcome: log?.outcome,
          status: m.status,
          kickoffTime: m.kickoffTime ?? log?.time ?? fixture?.time,
          firstGoalMinute: log?.firstGoalMinute,
        });
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        const local = bundle?.fixtures.find((f) => f.slug === selectedSlug);
        const log =
          selectedLogRow ??
          (local
            ? findLogMatch(
                bundle,
                local.homeTeam,
                local.awayTeam,
                local.matchDate,
              )
            : undefined);
        setMatchDetail({
          title: local
            ? `${local.matchDate} · ${local.homeTeam} vs ${local.awayTeam}`
            : selectedLogRow
              ? `${selectedLogRow.date} · ${selectedLogRow.home} vs ${selectedLogRow.away}`
              : '선택한 경기',
          predictions: local?.predictions ?? null,
          score: log?.score ?? selectedLogRow?.score,
          ht: log?.ht ?? selectedLogRow?.ht,
          outcome: log?.outcome ?? selectedLogRow?.outcome,
          status: local?.status,
          kickoffTime: local?.time ?? log?.time ?? selectedLogRow?.time,
          firstGoalMinute:
            log?.firstGoalMinute ?? selectedLogRow?.firstGoalMinute,
        });
      })
      .finally(() => {
        if (!cancelled) {
          setMatchLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [visible, selectedSlug, bundle, selectedLogRow]);

  const onPickLogMatch = useCallback(
    (slug: string | undefined, row: TeamMatchLogRow) => {
      if (!bundle) {
        return;
      }
      const resolved = slug ?? resolveFixtureSlug(bundle, row);
      setSelectedLogRow(row);
      if (resolved) {
        setSelectedSlug(resolved);
        setTab('match');
        setMatchDetail({
          title: `${row.date} · ${row.home} vs ${row.away}`,
          predictions: null,
          score: row.score,
          ht: row.ht,
          outcome: row.outcome,
          kickoffTime: row.time,
          firstGoalMinute: row.firstGoalMinute,
        });
        return;
      }
      setTab('match');
      setMatchDetail({
        title: `${row.date} · ${row.home} vs ${row.away}`,
        predictions: null,
        score: row.score,
        ht: row.ht,
        outcome: row.outcome,
        kickoffTime: row.time,
        firstGoalMinute: row.firstGoalMinute,
      });
    },
    [bundle],
  );

  const headerLogo = team?.logoUrl ?? bundle?.logoUrl;
  const teamName = team?.team ?? bundle?.teamName ?? '';

  const projectionNote = useMemo(() => {
    if (!bundle?.projectionRunDate) {
      return undefined;
    }
    return `시뮬레이션 기준일 ${bundle.projectionRunDate} · 10,000회 몬테카를로`;
  }, [bundle?.projectionRunDate]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.modalRoot, { paddingTop: insets.top }]}>
        <View style={styles.modalHeader}>
          <View style={styles.headerTitleRow}>
            <TeamLogo name={teamName} uri={headerLogo} size={36} />
            <View style={styles.headerText}>
              <Text style={styles.modalTitle}>{teamName}</Text>
              <Text style={styles.modalSubtitle}>
                {league.title}
                {bundle?.season ? ` · ${bundle.season}` : season ? ` · ${season}` : ''}
              </Text>
            </View>
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>닫기</Text>
          </Pressable>
        </View>

        <TabBar active={tab} onChange={setTab} />

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={styles.muted}>팀 데이터 불러오는 중…</Text>
          </View>
        ) : error ? (
          <View style={styles.centered}>
            <Text style={styles.error}>{error}</Text>
            {team?.teamSlug && dataSource === 'football-charts' ? (
              <Pressable style={styles.retryBtn} onPress={() => void loadInsights()}>
                <Text style={styles.retryText}>다시 시도</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{
              paddingBottom: insets.bottom + 20,
              paddingHorizontal: 16,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {tab === 'team' && bundle ? (
              <>
                <Text style={styles.sectionTitle}>시즌 스탯</Text>
                <View style={styles.metricGrid}>
                  <MetricCard
                    label="xG (경기당)"
                    value={bundle.stats.xgAvg?.toFixed(2) ?? '—'}
                  />
                  <MetricCard
                    label="xGA"
                    value={bundle.stats.xgAgainstAvg?.toFixed(2) ?? '—'}
                  />
                  <MetricCard
                    label="슈팅"
                    value={bundle.stats.shotsAvg?.toFixed(1) ?? '—'}
                  />
                  <MetricCard
                    label="점유율 %"
                    value={
                      bundle.stats.possessionAvg !== undefined
                        ? bundle.stats.possessionAvg.toFixed(1)
                        : '—'
                    }
                  />
                </View>
                <Text style={styles.sectionTitle}>경기 로그</Text>
                <Text style={styles.hint}>
                  경기를 탭하면 예정 경기의 모델 탭으로 이동합니다.
                </Text>
                {bundle.matches.map((m) => (
                  <MatchLogRow
                    key={`${m.date}-${m.home}-${m.away}-${m.score ?? 'na'}`}
                    row={m}
                    onSelectFixture={onPickLogMatch}
                  />
                ))}
              </>
            ) : null}

            {tab === 'projection' && bundle ? (
              <>
                {projectionNote ? (
                  <Text style={styles.hint}>{projectionNote}</Text>
                ) : null}
                {!bundle.championIsTableOnly ? (
                  <Text style={styles.hint}>
                    이 리그는 플레이오프로 우승이 결정됩니다. 표의 우승 확률은 1위
                    확률입니다.
                  </Text>
                ) : null}
                {bundle.projection ? (
                  <View style={styles.metricGrid}>
                    <MetricCard
                      label="우승"
                      value={formatPercent(bundle.projection.title)}
                      accent={colors.gold}
                    />
                    <MetricCard
                      label="TOP 4"
                      value={formatPercent(bundle.projection.top4)}
                      accent={colors.gold}
                    />
                    <MetricCard
                      label="하위 3위 이내"
                      value={formatPercent(bundle.projection.bottom3)}
                      accent={colors.danger}
                    />
                    <MetricCard
                      label="예상 최종 승점"
                      value={bundle.projection.meanPts.toFixed(1)}
                    />
                    <MetricCard
                      label="승점 10–90%"
                      value={`${bundle.projection.p10Pts}–${bundle.projection.p90Pts}`}
                    />
                    <MetricCard
                      label="현재 승점"
                      value={String(bundle.projection.ptsNow)}
                    />
                  </View>
                ) : (
                  <Text style={styles.muted}>이 팀의 시즌 전망 데이터가 없습니다.</Text>
                )}
              </>
            ) : null}

            {tab === 'match' && bundle ? (
              <>
                <Text style={styles.sectionTitle}>예정 경기 · 모델</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.fixtureChips}
                >
                  {bundle.fixtures.map((f) => (
                    <FixtureChip
                      key={f.slug}
                      fixture={f}
                      selected={f.slug === selectedSlug}
                      onPress={() => {
                        setSelectedLogRow(null);
                        setSelectedSlug(f.slug);
                      }}
                    />
                  ))}
                </ScrollView>
                {bundle.fixtures.length === 0 ? (
                  <Text style={styles.muted}>
                    예정 경기가 없어 모델을 표시할 수 없습니다.
                  </Text>
                ) : matchLoading ? (
                  <ActivityIndicator color={colors.accent} style={styles.matchSpinner} />
                ) : (
                  <ModelBlock
                    title={matchDetail?.title ?? '경기 모델'}
                    score={matchDetail?.score}
                    ht={matchDetail?.ht}
                    outcome={matchDetail?.outcome}
                    status={matchDetail?.status}
                    kickoffTime={matchDetail?.kickoffTime}
                    firstGoalMinute={matchDetail?.firstGoalMinute}
                    predictions={matchDetail?.predictions ?? null}
                  />
                )}
              </>
            ) : null}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

function FixtureChip({
  fixture,
  selected,
  onPress,
}: {
  fixture: FixtureWithModel;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {fixture.matchDate.slice(5)} {fixture.homeTeam.slice(0, 3)}–
        {fixture.awayTeam.slice(0, 3)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  modalHeader: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    minWidth: 0,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.surfaceAlt,
  },
  closeBtnText: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 13,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  tabSelected: {
    backgroundColor: colors.accentDark,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textAlign: 'center',
  },
  tabLabelSelected: {
    color: colors.text,
  },
  scroll: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 8,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: colors.danger,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 8,
    backgroundColor: colors.accentDark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: {
    color: colors.text,
    fontWeight: '700',
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  metricCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricLabel: {
    color: colors.textMuted,
    fontSize: 11,
    marginBottom: 4,
  },
  metricValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  panelBlock: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 8,
  },
  blockTitle: {
    color: colors.gold,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  scoreBlock: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  scoreLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  scoreLine: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 1,
  },
  scheduledBadge: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '800',
  },
  scoreMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  logDate: {
    width: 52,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  logBody: {
    flex: 1,
    minWidth: 0,
  },
  logTeams: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  logMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  logChevron: {
    color: colors.textMuted,
    fontSize: 18,
  },
  fixtureChips: {
    gap: 8,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.surfaceAlt,
  },
  chipSelected: {
    backgroundColor: colors.accentDark,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: colors.text,
  },
  matchSpinner: {
    marginTop: 16,
  },
});