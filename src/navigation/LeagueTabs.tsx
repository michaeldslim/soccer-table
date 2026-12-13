import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { DarkTheme, NavigationContainer, useIsFocused } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LeagueChipTabBar } from './LeagueChipTabBar';
import { LEAGUES } from '../constants/leagues';
import type { LeagueConfig } from '../constants/leagues';
import { LeagueScreen } from '../screens/LeagueScreen';
import { colors as palette } from '../theme/colors';

const Tab = createMaterialTopTabNavigator();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: palette.bg,
    card: palette.surface,
    text: palette.text,
    border: palette.border,
    primary: palette.accent,
  },
};

const styles = StyleSheet.create({
  safeTop: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  placeholder: {
    flex: 1,
    backgroundColor: palette.bg,
  },
});

function FocusedLeagueScreen({ league }: { league: LeagueConfig }) {
  const isFocused = useIsFocused();
  if (!isFocused) {
    return <View style={styles.placeholder} />;
  }
  return <LeagueScreen league={league} />;
}

export function LeagueTabs() {
  return (
    <SafeAreaView style={styles.safeTop} edges={['top', 'left', 'right']}>
      <NavigationContainer theme={navTheme}>
        <Tab.Navigator
          tabBar={(props) => <LeagueChipTabBar {...props} />}
          screenOptions={{
            tabBarScrollEnabled: false,
            sceneStyle: { backgroundColor: palette.bg },
          }}
        >
          {LEAGUES.map((league) => (
            <Tab.Screen
              key={league.id}
              name={league.id}
              options={{ title: league.shortTitle }}
            >
              {() => <FocusedLeagueScreen league={league} />}
            </Tab.Screen>
          ))}
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaView>
  );
}