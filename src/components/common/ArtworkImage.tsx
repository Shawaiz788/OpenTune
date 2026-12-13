/**
 * ArtworkImage — Bulletproof Artwork Renderer (Inspired by Square's Artwork.kt)
 *
 * Guarantees images load reliably across Android, iOS, and Web:
 * 1. Normalizes flaky CDNs (`c.saavncdn.com`, which often sends broken
 *    `Content-Type: application/octet-stream`) via `wsrv.nl` Cloudflare WebP proxy.
 * 2. On Web, sets `referrerPolicy="no-referrer"` so Google/YouTube CDNs
 *    (`lh3.googleusercontent.com`, `yt3.googleusercontent.com`, `i.ytimg.com`)
 *    never return 403 due to `localhost` Referer headers.
 * 3. Automatic multi-step `onError` retry chain:
 *    primary -> wsrv.nl WebP proxy -> YouTube hqdefault fallback -> Square GeneratedCover
 *    (deterministic dark-slate gradient + large muted initial — never a blank grey box!).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Music2 } from 'lucide-react-native';
import { usePreferences } from '../../context/PreferencesContext';
import { isPlaceholderAvatar } from '../../services/ytmusic-parser';

interface ArtworkImageProps {
  uri?: string | null;
  title?: string;
  size?: number;
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  borderRadius?: number;
  isCircular?: boolean;
  style?: StyleProp<ViewStyle>;
  contentFit?: 'cover' | 'contain';
}

function toWsrvProxy(rawUrl: string, px = 500): string {
  const cleaned = rawUrl.replace(/^https?:\/\//i, '');
  return `https://wsrv.nl/?url=${encodeURIComponent(cleaned)}&w=${px}&h=${px}&fit=cover&output=webp&n=-1`;
}

function buildFallbackChain(rawUri?: string | null, px = 500): string[] {
  if (!rawUri || isPlaceholderAvatar(rawUri)) return [];
  const uri = rawUri.trim();
  if (!uri) return [];
  if (uri.startsWith('file://') || uri.startsWith('data:')) return [uri];

  const chain: string[] = [];

  // c.saavncdn.com frequently sends broken `application/octet-stream` headers on JPGs,
  // which Chrome blocks. Route straight through wsrv.nl for fast Cloudflare image/webp!
  if (uri.includes('saavncdn.com')) {
    chain.push(toWsrvProxy(uri, px));
    chain.push(uri);
  } else {
    chain.push(uri);
    // If sddefault.jpg 404s on an obscure YouTube video, drop to hqdefault.jpg
    const ytMatch = uri.match(/i\.ytimg\.com\/vi\/([a-zA-Z0-9_-]{11})\//);
    if (ytMatch?.[1] && !uri.includes('/hqdefault.jpg')) {
      chain.push(`https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`);
    }
    if (!uri.includes('wsrv.nl')) {
      chain.push(toWsrvProxy(uri, px));
    }
  }

  return chain;
}

/**
 * Deterministic Square-style subtle dark-slate cover derived from the title
 * when an image is genuinely missing or 404 across all CDNs.
 */
function titleSlateGradient(title: string, isDark: boolean): [string, string] {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % 5;
  if (isDark) {
    const darkPalettes: [string, string][] = [
      ['#262934', '#16181F'],
      ['#2A2632', '#18161E'],
      ['#242B2D', '#151A1C'],
      ['#2C2826', '#1A1716'],
      ['#252730', '#14161B'],
    ];
    return darkPalettes[idx];
  }
  const lightPalettes: [string, string][] = [
    ['#E2E5EE', '#CFD4E0'],
    ['#E7E2EC', '#D6CFE0'],
    ['#DFEAEB', '#CCDADC'],
    ['#EBE4DF', '#DBD2CB'],
    ['#E3E5EB', '#D2D5DE'],
  ];
  return lightPalettes[idx];
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  uri,
  title = '',
  size,
  width,
  height,
  borderRadius = 12,
  isCircular = false,
  style,
  contentFit = 'cover',
}) => {
  const { theme } = usePreferences();
  const targetPx = typeof size === 'number' ? Math.max(300, Math.min(720, size * 2)) : 500;

  const candidates = useMemo(() => buildFallbackChain(uri, targetPx), [uri, targetPx]);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setCandidateIdx(0);
    setLoaded(false);
  }, [uri]);

  const currentUrl = candidates[candidateIdx];
  const resolvedRadius = isCircular ? 999 : borderRadius;
  const dimStyle: ViewStyle = {
    width: width ?? size ?? '100%',
    height: height ?? size ?? '100%',
    borderRadius: resolvedRadius,
  };

  const handleError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => prev + 1);
    } else {
      setCandidateIdx(candidates.length);
    }
  };

  const initial = (title || '').trim().charAt(0).toUpperCase();
  const [gradStart, gradEnd] = titleSlateGradient(title || 'O', theme.isDark);

  return (
    <View
      style={[
        styles.container,
        dimStyle,
        { backgroundColor: theme.surfaceRaised },
        style,
      ]}
    >
      {currentUrl ? (
        Platform.OS === 'web' ? (
          <>
            {!loaded && (
              <LinearGradient
                colors={[gradStart, gradEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <img
              src={currentUrl}
              alt={title || ''}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              onError={handleError}
              style={{
                width: '100%',
                height: '100%',
                objectFit: contentFit,
                display: 'block',
                opacity: loaded ? 1 : 0,
                transition: 'opacity 220ms ease-out',
              }}
            />
          </>
        ) : (
          <ExpoImage
            source={{ uri: currentUrl }}
            style={StyleSheet.absoluteFill}
            contentFit={contentFit}
            transition={220}
            cachePolicy="memory-disk"
            onLoad={() => setLoaded(true)}
            onError={handleError}
          />
        )
      ) : (
        <LinearGradient
          colors={[gradStart, gradEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.fallbackCenter]}
        >
          {initial ? (
            <Text
              style={[
                styles.monogram,
                {
                  color: theme.isDark
                    ? 'rgba(247, 248, 250, 0.24)'
                    : 'rgba(20, 21, 25, 0.22)',
                  fontSize: typeof size === 'number' ? Math.max(16, Math.round(size * 0.34)) : 32,
                },
              ]}
            >
              {initial}
            </Text>
          ) : (
            <Music2 size={22} color={theme.textSubdued} />
          )}
        </LinearGradient>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
  },
  fallbackCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogram: {
    fontWeight: '700',
    letterSpacing: -1,
  },
});
