import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Home, Compass, Search, Library } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreferences } from '../../src/context/PreferencesContext';
import { GlassSurface } from '../../src/components/common/GlassSurface';
import { MiniPlayer } from '../../src/components/player/MiniPlayer';

const VISIBLE_TABS = ['index', 'explore', 'search', 'library'];

function AdaptiveTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { prefs, theme } = usePreferences();
  const bottomOffset = Math.max(insets.bottom, 10);

  const visibleRoutes = state.routes.filter((r) => VISIBLE_TABS.includes(r.name));

  const renderTabButtons = () => (
    <View style={styles.tabRow}>
      {visibleRoutes.map((route) => {
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const routeIndex = state.routes.findIndex((r) => r.key === route.key);
        const isFocused = state.index === routeIndex;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            Haptics.selectionAsync().catch(() => {});
            navigation.navigate(route.name);
          }
        };

        const iconColor = isFocused ? theme.accent : theme.textSecondary;
        const activePuckBg = theme.isDark
          ? 'rgba(255, 255, 255, 0.11)'
          : 'rgba(21, 22, 26, 0.08)';

        const renderIcon = () => {
          const stroke = isFocused ? 2.3 : 1.85;
          const iconSize = prefs.navBarStyle === 'compact' ? 22 : 20;
          if (route.name === 'index') {
            return <Home size={iconSize} color={iconColor} strokeWidth={stroke} />;
          }
          if (route.name === 'explore') {
            return <Compass size={iconSize} color={iconColor} strokeWidth={stroke} />;
          }
          if (route.name === 'search') {
            return <Search size={iconSize} color={iconColor} strokeWidth={stroke} />;
          }
          return <Library size={iconSize} color={iconColor} strokeWidth={stroke} />;
        };

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            onPress={onPress}
            activeOpacity={0.75}
            style={[
              styles.tabItem,
              isFocused && prefs.navBarStyle !== 'classic' && { backgroundColor: activePuckBg },
            ]}
          >
            {renderIcon()}
            {prefs.navBarStyle !== 'compact' && (
              <Text
                style={[
                  styles.tabLabel,
                  { color: isFocused ? theme.accent : theme.textSecondary },
                  isFocused && styles.tabLabelActive,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  if (prefs.navBarStyle === 'classic') {
    return (
      <View style={styles.classicWrapper} pointerEvents="box-none">
        <View style={styles.classicMiniSlot} pointerEvents="box-none">
          <MiniPlayer />
        </View>
        <View
          style={[
            styles.classicBar,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          {renderTabButtons()}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[styles.dockContainer, { paddingBottom: bottomOffset }]}
      pointerEvents="box-none"
    >
      {/* Floating MiniPlayer sits 8px above the tab capsule */}
      <View style={styles.miniPlayerSlot} pointerEvents="box-none">
        <MiniPlayer />
      </View>

      {/* Square-proportioned Floating Glass Capsule (or Compact Pill) */}
      <GlassSurface
        style={[
          styles.capsule,
          prefs.navBarStyle === 'compact' && styles.compactCapsule,
        ]}
        borderRadius={30}
        strong
      >
        {renderTabButtons()}
      </GlassSurface>
    </View>
  );
}

export default function TabLayout() {
  const { theme } = usePreferences();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Tabs
        tabBar={(props) => <AdaptiveTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.background },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="explore" options={{ title: 'New' }} />
        <Tabs.Screen name="search" options={{ title: 'Search' }} />
        <Tabs.Screen name="library" options={{ title: 'Library' }} />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  dockContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    zIndex: 100,
  },
  miniPlayerSlot: {
    marginBottom: 8,
  },
  capsule: {
    height: 58,
    paddingVertical: 5,
    paddingHorizontal: 5,
    elevation: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.36,
    shadowRadius: 18,
  },
  compactCapsule: {
    height: 50,
    width: '74%',
    alignSelf: 'center',
  },
  classicWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
  },
  classicMiniSlot: {
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  classicBar: {
    height: 62,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    paddingHorizontal: 10,
  },
  tabRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
});
