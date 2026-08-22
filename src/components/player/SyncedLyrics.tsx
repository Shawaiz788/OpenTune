import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import Colors from '../../constants/Colors';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { LyricLine } from '../../types/music';

export const SyncedLyrics: React.FC = () => {
  const { lyrics, isLoadingLyrics, positionMillis, seekTo } = useAudioPlayer();
  const scrollViewRef = useRef<ScrollView | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);

  const syncedLines: LyricLine[] = lyrics?.syncedLyrics || [];
  const hasSynced = syncedLines.length > 0;

  // Track the active lyric line based on playback position
  useEffect(() => {
    if (!hasSynced) return;

    let index = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (positionMillis >= syncedLines[i].timeMs) {
        index = i;
      } else {
        break;
      }
    }

    if (index !== activeLineIndex) {
      setActiveLineIndex(index);
      // Auto-scroll to center the active line
      if (scrollViewRef.current && index >= 0) {
        const approximateLineHeight = 52;
        const scrollY = Math.max(0, index * approximateLineHeight - 120);
        scrollViewRef.current.scrollTo({ y: scrollY, animated: true });
      }
    }
  }, [positionMillis, hasSynced, syncedLines, activeLineIndex]);

  if (isLoadingLyrics) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading lyrics...</Text>
      </View>
    );
  }

  if (!lyrics?.success || (!hasSynced && !lyrics?.plainLyrics)) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyTitle}>Lyrics not available</Text>
        <Text style={styles.emptySubtitle}>
          We couldn't find lyrics for this song
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      ref={scrollViewRef}
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {hasSynced ? (
        syncedLines.map((line, idx) => {
          const isActive = idx === activeLineIndex;
          const isPassed = idx < activeLineIndex;

          return (
            <TouchableOpacity
              key={`${idx}_${line.timeMs}`}
              onPress={() => seekTo(line.timeMs)}
              activeOpacity={0.7}
              style={styles.lyricLineWrapper}
            >
              <Text
                style={[
                  styles.lyricText,
                  isActive && styles.activeLyricText,
                  isPassed && styles.passedLyricText,
                ]}
              >
                {line.text}
              </Text>
            </TouchableOpacity>
          );
        })
      ) : (
        <View style={styles.plainLyricsWrapper}>
          <Text style={styles.plainLyricsText}>{lyrics.plainLyrics}</Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 12,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptySubtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  lyricLineWrapper: {
    paddingVertical: 10,
  },
  lyricText: {
    color: Colors.textSubdued,
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 32,
  },
  activeLyricText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 36,
  },
  passedLyricText: {
    color: Colors.textSecondary,
  },
  plainLyricsWrapper: {
    paddingVertical: 12,
  },
  plainLyricsText: {
    color: Colors.text,
    fontSize: 18,
    lineHeight: 30,
    fontWeight: '500',
  },
});
