import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useBottomInset } from '../hooks/useBottomInset';
import { colors } from '../theme/colors';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 하단 홈 인디케이터/네비게이션 바 여백 (기본 true) */
  padBottom?: boolean;
};

export function Screen({ children, style, padBottom = true }: Props) {
  const bottomInset = useBottomInset();

  return (
    <View
      style={[
        styles.root,
        padBottom && { paddingBottom: bottomInset },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});