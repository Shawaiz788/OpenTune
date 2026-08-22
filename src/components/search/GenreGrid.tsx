import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Colors from '../../constants/Colors';
import { GENRE_CATEGORIES, GenreCategory } from '../../constants/Genres';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 40) / 2;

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
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={genre.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.card}
            >
              <Text style={styles.title}>{genre.title}</Text>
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
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardWrapper: {
    width: CARD_WIDTH,
    height: 96,
    borderRadius: 8,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  card: {
    flex: 1,
    padding: 12,
    justifyContent: 'flex-start',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    maxWidth: '85%',
  },
});
