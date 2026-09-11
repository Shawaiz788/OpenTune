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
  const { lyrics, isLoadingLyrics, positionMillis, seekTo, currentTrack, fetchLyricsForCurrentTrack } = useAudioPlayer();
  const scrollViewRef = useRef<ScrollView | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);

  const syncedLines: LyricLine[] = lyrics?.syncedLyrics || [];
  const hasSynced = syncedLines.length > 0;

  // Auto-fetch lyrics if not yet loaded when lyrics tab is viewed
  useEffect(() => {
    if (!lyrics && !isLoadingLyrics && currentTrack) {
      fetchLyricsForCurrentTrack();
    }
  }, [currentTrack, lyrics, isLoadingLyrics, fetchLyricsForCurrentTrack]);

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
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading lyrics...</Text>
      </View>
    );
  }

  if (!lyrics?.success || (!hasSynced && !lyrics?.plainLyrics)) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyTitle}>Lyrics not available</Text>
        <Text style={styles.emptySubtitle}>
          We couldn&apos;t find lyrics for this track
        </Text>
        <TouchableOpacity
          onPress={() => fetchLyricsForCurrentTrack()}
          style={styles.retryButton}
          activeOpacity={0.8}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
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
    width: '100%',
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 140,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 15,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  retryButtonText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  lyricLineWrapper: {
    paddingVertical: 12,
  },
  lyricText: {
    fontSize: 22,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.35)',
    lineHeight: 32,
  },
  activeLyricText: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    transform: [{ scale: 1.02 }],
  },
  passedLyricText: {
    color: 'rgba(255, 255, 255, 0.5)',
  },
  plainLyricsWrapper: {
    paddingVertical: 20,
  },
  plainLyricsText: {
    fontSize: 18,
    lineHeight: 30,
    color: Colors.text,
    fontWeight: '500',
    textAlign: 'center',
  },
});
