import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors } from '../theme/colors';

type Props = {
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
};

export function StatePanel({ loading, error, onRetry }: Props) {
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.caption}>리그 데이터 불러오는 중…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        {onRetry ? (
          <Pressable style={styles.button} onPress={onRetry}>
            <Text style={styles.buttonText}>다시 시도</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  error: {
    color: colors.danger,
    textAlign: 'center',
    lineHeight: 20,
  },
  button: {
    marginTop: 4,
    backgroundColor: colors.accentDark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  buttonText: {
    color: colors.text,
    fontWeight: '700',
  },
});