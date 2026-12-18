import React, { useCallback, useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { colors } from '../../theme';
import type { RootStackParamList } from '../../navigation/types';
import { openLegalPage } from '../../constants/legal';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Legacy Legal route — opens the published Selorg webapp page and returns.
 * Account screen uses openLegalPage directly; this keeps deep links working.
 */
export default function PolicyScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'Legal'>>();
  const kind = route.params.type === 'terms' ? 'terms' : 'privacy';

  const open = useCallback(() => {
    void openLegalPage(kind).finally(() => {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    });
  }, [kind, navigation]);

  useEffect(() => {
    open();
  }, [open]);

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
