/**
 * AmbientArtworkBackdrop — Strictly scoped to single-subject screens ONLY
 * (Full-Screen Now Playing & individual Album/Playlist headers).
 * Uses `no-referrer` on Web & `wsrv.nl` normalization for `saavncdn.com` so backdrops never fail.
 */
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

interface AmbientArtworkBackdropProps {
  imageUrl?: string;
  intensity?: 'full' | 'header';
  groundColor?: string;
}

function normalizeBackdropUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.includes('saavncdn.com')) {
    const cleaned = url.replace(/^https?:\/\//i, '');
    return `https://wsrv.nl/?url=${encodeURIComponent(cleaned)}&w=240&h=240&fit=cover&output=webp`;
  }
  return url;
}

export const AmbientArtworkBackdrop: React.FC<AmbientArtworkBackdropProps> = ({
  imageUrl,
  intensity = 'full',
  groundColor = '#0A0A0C',
}) => {
  const isHeader = intensity === 'header';
  const normalizedUrl = normalizeBackdropUrl(imageUrl);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: groundColor },
        isHeader && styles.headerHeight,
      ]}
      pointerEvents="none"
    >
      {normalizedUrl ? (
        Platform.OS === 'web' ? (
          <img
            src={normalizedUrl}
            alt=""
            referrerPolicy="no-referrer"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scale(1.35)',
              filter: 'blur(42px) saturate(1.25)',
              opacity: isHeader ? 0.55 : 0.72,
            }}
          />
        ) : (
          <>
            <Image
              source={{ uri: normalizedUrl }}
              style={styles.farLayer}
              contentFit="cover"
              blurRadius={46}
              transition={550}
              cachePolicy="memory-disk"
            />
            <Image
              source={{ uri: normalizedUrl }}
              style={[styles.nearLayer, isHeader && { opacity: 0.2 }]}
              contentFit="cover"
              blurRadius={22}
              transition={550}
              cachePolicy="memory-disk"
            />
          </>
        )
      ) : (
        <LinearGradient
          colors={['#1C1D22', '#121317', groundColor]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      <LinearGradient
        colors={
          isHeader
            ? [
                'rgba(10, 10, 12, 0.22)',
                'rgba(10, 10, 12, 0.62)',
                'rgba(10, 10, 12, 0.90)',
                groundColor,
              ]
            : [
                'rgba(10, 10, 12, 0.34)',
                'rgba(10, 10, 12, 0.56)',
                'rgba(10, 10, 12, 0.84)',
                'rgba(10, 10, 12, 0.96)',
              ]
        }
        locations={[0, 0.38, 0.74, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  headerHeight: {
    bottom: undefined,
    height: 360,
  },
  farLayer: {
    ...StyleSheet.absoluteFillObject,
    transform: [{ scale: 1.35 }],
    opacity: 0.78,
  },
  nearLayer: {
    ...StyleSheet.absoluteFillObject,
    transform: [{ scale: 1.15 }, { translateY: 34 }],
    opacity: 0.28,
  },
});
