import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { usePreferences } from '../../context/PreferencesContext';
import { LyricLine } from '../../types/music';

export const SyncedLyrics: React.FC = () => {
  const { prefs } = usePreferences();
  const {
    lyrics,
    isLoadingLyrics,
    positionMillis,
    seekTo,
    currentTrack,
    fetchLyricsForCurrentTrack,
  } = useAudioPlayer();
  const scrollViewRef = useRef<ScrollView | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);

  const syncedLines: LyricLine[] = lyrics?.syncedLyrics || [];
  const hasSynced = syncedLines.length > 0;

  useEffect(() => {
    if (!lyrics && !isLoadingLyrics && currentTrack) {
      fetchLyricsForCurrentTrack();
    }
  }, [currentTrack, lyrics, isLoadingLyrics, fetchLyricsForCurrentTrack]);

  useEffect(() => {
    if (!hasSynced) return;
    const adjustedPos = positionMillis + prefs.lyricsOffsetMs;

    let index = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (adjustedPos >= syncedLines[i].timeMs) {
        index = i;
      } else {
        break;
      }
    }

    if (index !== activeLineIndex) {
      setActiveLineIndex(index);
      if (prefs.lyricsAutoScroll && scrollViewRef.current && index >= 0) {
        const lineHeight =
          prefs.lyricsFontSize === 'compact'
            ? 48
            : prefs.lyricsFontSize === 'large'
            ? 68
            : 58;
        const scrollY = Math.max(0, index * lineHeight - 150);
        scrollViewRef.current.scrollTo({ y: scrollY, animated: true });
      }
    }
  }, [
    positionMillis,
    hasSynced,
    syncedLines,
    activeLineIndex,
    prefs.lyricsAutoScroll,
    prefs.lyricsOffsetMs,
    prefs.lyricsFontSize,
  ]);

  const baseFontSize =
    prefs.lyricsFontSize === 'compact' ? 19 : prefs.lyricsFontSize === 'large' ? 27 : 23;
  const activeFontSize = baseFontSize + 5;
  const textAlign = prefs.lyricsAlign;

  if (isLoadingLyrics) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.loadingText}>Finding synchronized lyrics...</Text>
      </View>
    );
  }

  if (!lyrics?.success || (!hasSynced && !lyrics?.plainLyrics)) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyTitle}>No lyrics found</Text>
        <Text style={styles.emptySubtitle}>
          Lyrics aren&apos;t available for this recording yet.
        </Text>
        <TouchableOpacity
          onPress={() => fetchLyricsForCurrentTrack()}
          style={styles.retryButton}
          activeOpacity={0.8}
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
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
          const isNear = Math.abs(idx - activeLineIndex) === 1;

          return (
            <TouchableOpacity
              key={`${idx}_${line.timeMs}`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                seekTo(Math.max(0, line.timeMs - prefs.lyricsOffsetMs));
              }}
              activeOpacity={0.7}
              style={styles.lyricLineWrapper}
            >
              <Text
                style={[
                  styles.lyricText,
                  {
                    fontSize: isActive ? activeFontSize : baseFontSize,
                    lineHeight: (isActive ? activeFontSize : baseFontSize) + 10,
                    textAlign,
                  },
                  isNear && styles.nearLyricText,
                  isPassed && styles.passedLyricText,
                  isActive && styles.activeLyricText,
                ]}
              >
                {line.text}
              </Text>
            </TouchableOpacity>
          );
        })
      ) : (
        <View style={styles.plainLyricsWrapper}>
          <Text
            style={[
              styles.plainLyricsText,
              { fontSize: baseFontSize - 3, lineHeight: baseFontSize + 9, textAlign },
            ]}
          >
            {lyrics.plainLyrics}
          </Text>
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
    paddingHorizontal: 26,
    paddingTop: 36,
    paddingBottom: 150,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: 'rgba(247, 248, 250, 0.65)',
    fontWeight: '600',
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: '#F7F8FA',
    letterSpacing: -0.4,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: 'rgba(247, 248, 250, 0.65)',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  retryButtonText: {
    color: '#F7F8FA',
    fontSize: 14,
    fontWeight: '700',
  },
  lyricLineWrapper: {
    paddingVertical: 10,
  },
  lyricText: {
    fontWeight: '700',
    letterSpacing: -0.4,
    color: 'rgba(255, 255, 255, 0.24)',
  },
  nearLyricText: {
    color: 'rgba(255, 255, 255, 0.44)',
  },
  passedLyricText: {
    color: 'rgba(255, 255, 255, 0.36)',
  },
  activeLyricText: {
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#FFFFFF',
  },
  plainLyricsWrapper: {
    paddingVertical: 18,
  },
  plainLyricsText: {
    color: '#F7F8FA',
    fontWeight: '500',
  },
});
