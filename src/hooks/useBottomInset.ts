import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** edge-to-edge Android에서 insets.bottom 이 0인 기기(일부 갤럭시) 보정 */
const ANDROID_MIN_BOTTOM_INSET = 20;

export function useBottomInset(): number {
  const { bottom } = useSafeAreaInsets();
  if (bottom > 0) {
    return bottom;
  }
  return Platform.OS === 'android' ? ANDROID_MIN_BOTTOM_INSET : 0;
}