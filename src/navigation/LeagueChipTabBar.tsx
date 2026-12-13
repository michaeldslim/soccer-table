import type { MaterialTopTabBarProps } from '@react-navigation/material-top-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';

export function LeagueChipTabBar({
  state,
  descriptors,
  navigation,
}: MaterialTopTabBarProps) {
  return (
    <View style={styles.bar}>
      <View style={styles.chipRow}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { title } = descriptors[route.key].options;
          const label = title ?? route.name;

          return (
            <Pressable
              key={route.key}
              onPress={() => {
                if (!focused) {
                  navigation.navigate(route.name);
                }
              }}
              style={[styles.chip, focused && styles.chipFocused]}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
            >
              <Text style={[styles.chipLabel, focused && styles.chipLabelFocused]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.bg,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipFocused: {
    backgroundColor: colors.accentDark,
    borderColor: colors.accent,
  },
  chipLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  chipLabelFocused: {
    color: colors.text,
  },
});