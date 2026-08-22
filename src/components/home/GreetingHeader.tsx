import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Bell, Clock, Settings, User } from 'lucide-react-native';
import Colors from '../../constants/Colors';

interface GreetingHeaderProps {
  activeFilter: 'all' | 'music' | 'podcasts';
  onFilterChange: (filter: 'all' | 'music' | 'podcasts') => void;
}

export const GreetingHeader: React.FC<GreetingHeaderProps> = ({
  activeFilter,
  onFilterChange,
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <View style={styles.container}>
      {/* Top Header Row with Profile & Icons */}
      <View style={styles.topRow}>
        <View style={styles.profileWrapper}>
          <View style={styles.avatar}>
            <User size={18} color="#000000" />
          </View>
          <Text style={styles.greetingText}>{getGreeting()}</Text>
        </View>

        <View style={styles.iconsRow}>
          <TouchableOpacity style={styles.iconBtn}>
            <Bell size={22} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn}>
            <Clock size={22} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn}>
            <Settings size={22} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Pills */}
      <View style={styles.pillsRow}>
        <TouchableOpacity
          style={[styles.pill, activeFilter === 'all' && styles.activePill]}
          onPress={() => onFilterChange('all')}
        >
          <Text
            style={[
              styles.pillText,
              activeFilter === 'all' && styles.activePillText,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pill, activeFilter === 'music' && styles.activePill]}
          onPress={() => onFilterChange('music')}
        >
          <Text
            style={[
              styles.pillText,
              activeFilter === 'music' && styles.activePillText,
            ]}
          >
            Music
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pill, activeFilter === 'podcasts' && styles.activePill]}
          onPress={() => onFilterChange('podcasts')}
        >
          <Text
            style={[
              styles.pillText,
              activeFilter === 'podcasts' && styles.activePillText,
            ]}
          >
            Podcasts
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  profileWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#35C759',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  greetingText: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  iconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    padding: 6,
    marginLeft: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pill: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginRight: 8,
  },
  activePill: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  activePillText: {
    color: '#000000',
    fontWeight: '700',
  },
});
