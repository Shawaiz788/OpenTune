import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Clock, Settings } from 'lucide-react-native';
import { usePreferences } from '../../context/PreferencesContext';

export type HomeFilter = 'all' | 'trending' | 'artists' | 'playlists';

interface GreetingHeaderProps {
  activeFilter: HomeFilter;
  onFilterChange: (filter: HomeFilter) => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
}

const FILTERS: { id: HomeFilter; label: string }[] = [
  { id: 'all', label: 'For You' },
  { id: 'trending', label: 'Trending' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
];

export const GreetingHeader: React.FC<GreetingHeaderProps> = ({
  activeFilter,
  onFilterChange,
  onOpenSettings,
  onOpenHistory,
}) => {
  const { theme } = usePreferences();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <Text style={[styles.overline, { color: theme.accent }]}>OPENTUNE</Text>
          <Text
            style={[
              styles.greetingText,
              { color: theme.text, fontSize: 30 * theme.fontScale },
            ]}
          >
            {getGreeting()}
          </Text>
        </View>

        <View style={styles.iconsRow}>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
            onPress={onOpenHistory}
            activeOpacity={0.75}
          >
            <Clock size={19} color={theme.text} strokeWidth={2} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
            onPress={onOpenSettings}
            activeOpacity={0.75}
          >
            <Settings size={19} color={theme.text} strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillsRow}
      >
        {FILTERS.map((f) => {
          const active = activeFilter === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? theme.chipActiveBg : theme.chipBg,
                  borderColor: active ? theme.chipActiveBg : theme.border,
                },
              ]}
              onPress={() => onFilterChange(f.id)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: active ? theme.chipActiveText : theme.textSecondary },
                  active && styles.activePillText,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 16,
    paddingBottom: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    marginBottom: 16,
  },
  titleBlock: {
    flex: 1,
    paddingRight: 12,
  },
  overline: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  greetingText: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1.0,
  },
  iconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 8,
  },
  pill: {
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  activePillText: {
    fontWeight: '700',
  },
});
