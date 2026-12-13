import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';

type Props = {
  name: string;
  uri?: string;
  size?: number;
};

export function TeamLogo({ name, uri, size = 22 }: Props) {
  const boxStyle = { width: size, height: size };

  if (!uri) {
    return (
      <View style={[styles.placeholder, boxStyle]}>
        <Text style={[styles.initial, { fontSize: size * 0.45 }]}>
          {name.trim().charAt(0).toUpperCase()}
        </Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={boxStyle}
      contentFit="contain"
      transition={120}
      accessibilityLabel={`${name} logo`}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    borderRadius: 6,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: colors.textMuted,
    fontWeight: '800',
  },
});