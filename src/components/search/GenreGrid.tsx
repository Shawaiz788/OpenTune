import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Disc3 } from 'lucide-react-native';
import { GENRE_CATEGORIES, GenreCategory } from '../../constants/Genres';
import { usePreferences } from '../../context/PreferencesContext';
import { ScalePressable } from '../common/ScalePressable';

interface GenreGridProps {
  onSelectGenre?: (genre: GenreCategory) => void;
}

export const GenreGrid: React.FC<GenreGridProps> = ({ onSelectGenre }) => {
  const router = useRouter();
  const { theme } = usePreferences();

  const handlePress = (genre: GenreCategory) => {
    if (onSelectGenre) {
      onSelectGenre(genre);
    } else {
      router.push(`/genre/${genre.id}` as any);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.eyebrow, { color: theme.textSubdued }]}>DISCOVER</Text>
      <Text style={[styles.sectionHeader, { color: theme.text }]}>Moods & Genres</Text>
      <View style={styles.grid}>
        {GENRE_CATEGORIES.map((genre) => (
          <ScalePressable
            key={genre.id}
            style={[styles.cardWrapper, { borderRadius: theme.cardRadius }]}
            onPress={() => handlePress(genre)}
            scaleTo={0.96}
          >
            <LinearGradient
              colors={genre.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.card}
            >
              <Text style={styles.title} numberOfLines={2}>
                {genre.title}
              </Text>
              <View style={styles.decorativeIconBox}>
                <Disc3 size={42} color="rgba(255, 255, 255, 0.22)" />
              </View>
            </LinearGradient>
          </ScalePressable>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  sectionHeader: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  cardWrapper: {
    width: '48.2%',
    height: 98,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
  },
  card: {
    flex: 1,
    padding: 14,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    maxWidth: '78%',
    lineHeight: 20,
    zIndex: 2,
  },
  decorativeIconBox: {
    position: 'absolute',
    bottom: -8,
    right: -6,
    transform: [{ rotate: '18deg' }],
  },
});
