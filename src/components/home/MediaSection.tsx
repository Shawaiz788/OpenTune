import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Colors from '../../constants/Colors';
import { MediaCard } from '../common/MediaCard';

export interface MediaSectionItem {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  isCircular?: boolean;
  onPress: () => void;
}

interface MediaSectionProps {
  title: string;
  subtitle?: string;
  items: MediaSectionItem[];
  cardSize?: number;
  onSeeAll?: () => void;
}

export const MediaSection: React.FC<MediaSectionProps> = ({
  title,
  subtitle,
  items,
  cardSize = 148,
  onSeeAll,
}) => {
  if (!items || items.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrapper}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        {onSeeAll && (
          <TouchableOpacity onPress={onSeeAll}>
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {items.map((item, idx) => (
          <MediaCard
            key={`${item.id || 'media'}_${idx}`}
            title={item.title}
            subtitle={item.subtitle}
            imageUrl={item.imageUrl}
            isCircular={item.isCircular}
            size={cardSize}
            onPress={item.onPress}
          />
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  titleWrapper: {
    flex: 1,
  },
  title: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  seeAllText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
});
