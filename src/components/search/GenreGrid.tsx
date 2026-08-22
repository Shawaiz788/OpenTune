import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Disc3 } from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { GENRE_CATEGORIES, GenreCategory } from '../../constants/Genres';

interface GenreGridProps {
  onSelectGenre?: (genre: GenreCategory) => void;
}

export const GenreGrid: React.FC<GenreGridProps> = ({ onSelectGenre }) => {
  const router = useRouter();

  const handlePress = (genre: GenreCategory) => {
    if (onSelectGenre) {
      onSelectGenre(genre);
    } else {
      router.push(`/genre/${genre.id}` as any);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionHeader}>Browse all</Text>
      <View style={styles.grid}>
        {GENRE_CATEGORIES.map((genre) => (
          <TouchableOpacity
            key={genre.id}
            style={styles.cardWrapper}
            onPress={() => handlePress(genre)}
            activeOpacity={0.85}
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
              <View style={styles.decorativeCircle} />
              <View style={styles.decorativeIconBox}>
                <Disc3 size={42} color="rgba(255, 255, 255, 0.22)" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },
  sectionHeader: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  cardWrapper: {
    width: '48.2%',
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  card: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    maxWidth: '75%',
    lineHeight: 20,
    zIndex: 2,
  },
  decorativeCircle: {
    position: 'absolute',
    bottom: -15,
    right: -15,
    width: 65,
    height: 65,
    borderRadius: 33,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    transform: [{ rotate: '-15deg' }],
  },
  decorativeIconBox: {
    position: 'absolute',
    bottom: -8,
    right: -6,
    transform: [{ rotate: '18deg' }],
    opacity: 0.9,
  },
});

