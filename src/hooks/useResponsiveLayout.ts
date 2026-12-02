import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveLayout } from '../utils/responsiveLayout';

export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return useMemo(
    () => ({
      ...resolveLayout(width, height),
      insets,
    }),
    [width, height, insets],
  );
}
