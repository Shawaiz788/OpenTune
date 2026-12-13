import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { usePreferences } from '../../context/PreferencesContext';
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
  cardSize = 152,
  onSeeAll,
}) => {
  const { theme, prefs } = usePreferences();

  if (!items || items.length === 0) return null;

  return (
    <View style={[styles.container, { marginBottom: prefs.compactMode ? 18 : 28 }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrapper}>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.textSubdued }]}>
              {subtitle.toUpperCase()}
            </Text>
          ) : null}
          <Text
            style={[
              styles.title,
              { color: theme.text, fontSize: 23 * theme.fontScale },
            ]}
          >
            {title}
          </Text>
        </View>

        {onSeeAll && (
          <TouchableOpacity
            onPress={onSeeAll}
            style={[styles.seeAllBtn, { backgroundColor: theme.cardSurface }]}
          >
            <Text style={[styles.seeAllText, { color: theme.textSecondary }]}>See all</Text>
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
    paddingHorizontal: 22,
    marginBottom: 14,
  },
  titleWrapper: {
    flex: 1,
  },
  subtitle: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  title: {
    fontSize: 23,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  seeAllBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
});
