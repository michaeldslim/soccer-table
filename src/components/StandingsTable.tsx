import type { ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LeagueId } from '../constants/leagues';
import type { TableRow } from '../api/types';
import { useBottomInset } from '../hooks/useBottomInset';
import { colors } from '../theme/colors';
import { TeamLogo } from './TeamLogo';

type Props = {
  rows: TableRow[];
  leagueId?: LeagueId;
  /** 상단 고정 영역 (리그 정보·경기 카드 등) */
  header?: ReactNode;
  listFooter?: ReactNode;
  onTeamPress?: (row: TableRow) => void;
};

function positionRankStyle(leagueId: LeagueId | undefined, position: number) {
  if (position <= 4) {
    return styles.highlightUcl;
  }
  if (leagueId === 'epl' && position === 5) {
    return styles.highlightEuropa;
  }
  return undefined;
}

function TableHeaderRow() {
  return (
    <View style={[styles.row, styles.headerRow]}>
      <Text style={[styles.cell, styles.pos]}>#</Text>
      <Text style={[styles.cell, styles.teamHeader]}>팀</Text>
      <Text style={[styles.cell, styles.stat]}>경기</Text>
      <Text style={[styles.cell, styles.stat]}>GD</Text>
      <Text style={[styles.cell, styles.pts]}>승점</Text>
    </View>
  );
}

export function StandingsTable({
  rows,
  leagueId,
  header,
  listFooter,
  onTeamPress,
}: Props) {
  const bottomInset = useBottomInset();

  return (
    <View style={styles.root}>
      {header ? <View style={styles.fixedHeader}>{header}</View> : null}
      <View style={styles.tableBlock}>
        <Text style={styles.tableTitle}>순위표</Text>
        <TableHeaderRow />
        <FlatList
          data={rows}
          keyExtractor={(item) => `${item.position}-${item.team}`}
          style={styles.list}
          contentContainerStyle={{
            paddingBottom: bottomInset + 12,
          }}
          scrollIndicatorInsets={{ bottom: bottomInset }}
          ListFooterComponent={<>{listFooter}</>}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => onTeamPress?.(item)}
              disabled={!onTeamPress}
            >
              <Text
                style={[
                  styles.cell,
                  styles.pos,
                  positionRankStyle(leagueId, item.position),
                ]}
              >
                {item.position}
              </Text>
              <View style={styles.teamCell}>
                <TeamLogo name={item.team} uri={item.logoUrl} />
                <Text style={[styles.cell, styles.teamName]} numberOfLines={1}>
                  {item.team}
                </Text>
              </View>
              <Text style={[styles.cell, styles.stat]}>{item.played}</Text>
              <Text style={[styles.cell, styles.stat]}>
                {item.goalDifference > 0
                  ? `+${item.goalDifference}`
                  : item.goalDifference}
              </Text>
              <Text style={[styles.cell, styles.pts]}>{item.points}</Text>
            </Pressable>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  fixedHeader: {
    flexShrink: 0,
    paddingHorizontal: 16,
  },
  tableBlock: {
    flex: 1,
    paddingHorizontal: 16,
    minHeight: 0,
  },
  tableTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    paddingTop: 4,
    paddingBottom: 10,
  },
  list: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surfaceAlt,
  },
  headerRow: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 8,
    marginBottom: 4,
    borderBottomWidth: 0,
  },
  cell: {
    color: colors.text,
    fontSize: 13,
  },
  pos: {
    width: 28,
    fontWeight: '700',
    color: colors.textMuted,
  },
  teamHeader: {
    flex: 1,
    fontWeight: '600',
    paddingLeft: 30,
  },
  teamCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
    minWidth: 0,
  },
  teamName: {
    flex: 1,
    fontWeight: '600',
    minWidth: 0,
  },
  stat: {
    width: 36,
    textAlign: 'center',
    color: colors.textMuted,
  },
  pts: {
    width: 36,
    textAlign: 'right',
    fontWeight: '800',
    color: colors.accent,
  },
  highlightUcl: {
    color: colors.gold,
  },
  highlightEuropa: {
    color: colors.europa,
  },
});