import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

import { bootstrapAllLeagues } from './api/bootstrap';
import { LeagueTabs } from './navigation/LeagueTabs';
import { colors } from './theme/colors';

export default function App() {
  useEffect(() => {
    void bootstrapAllLeagues();
  }, []);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SafeAreaView style={styles.root} edges={['left', 'right']}>
        <StatusBar style="light" />
        <LeagueTabs />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});