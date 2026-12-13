import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Music2 } from 'lucide-react-native';
import { usePreferences } from '../../context/PreferencesContext';
import { ScalePressable } from './ScalePressable';

interface MediaCardProps {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  isCircular?: boolean;
  size?: number;
  onPress: () => void;
}

export const MediaCard: React.FC<MediaCardProps> = ({
  title,
  subtitle,
  imageUrl,
  isCircular = false,
  size = 152,
  onPress,
}) => {
  const { theme, prefs } = usePreferences();
  const effectiveSize = prefs.compactMode ? Math.round(size * 0.82) : size;
  const radius = isCircular ? 999 : theme.cardRadius;

  return (
    <ScalePressable
      style={[styles.container, { width: effectiveSize }]}
      onPress={onPress}
      scaleTo={0.96}
    >
      <View
        style={[
          styles.imageWrapper,
          {
            width: effectiveSize,
            height: effectiveSize,
            borderRadius: radius,
            backgroundColor: theme.surfaceRaised,
            borderColor: theme.border,
          },
        ]}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={[styles.image, { borderRadius: radius }]}
            contentFit="cover"
            transition={240}
            cachePolicy="memory-disk"
          />
        ) : (
          <View
            style={[
              styles.image,
              styles.placeholder,
              { borderRadius: radius, backgroundColor: theme.surfaceRaised },
            ]}
          >
            {isCircular && title ? (
              <Text style={[styles.monogram, { color: theme.textSecondary }]}>
                {title.trim().charAt(0).toUpperCase()}
              </Text>
            ) : (
              <Music2 size={28} color={theme.textSubdued} />
            )}
          </View>
        )}
      </View>

      <Text
        style={[
          styles.title,
          { color: theme.text, fontSize: 14.5 * theme.fontScale },
          isCircular && styles.centerText,
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>

      {subtitle ? (
        <Text
          style={[
            styles.subtitle,
            { color: theme.textSecondary, fontSize: 12 * theme.fontScale },
            isCircular && styles.centerText,
          ]}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      ) : null}
    </ScalePressable>
  );
};

const styles = StyleSheet.create({
  container: {
    marginRight: 13,
  },
  imageWrapper: {
    overflow: 'hidden',
    marginBottom: 9,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogram: {
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
  },
  centerText: {
    textAlign: 'center',
  },
});
