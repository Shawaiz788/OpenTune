/**
 * Floating MiniPlayer — Square-proportioned (52px tall, distinct from 58px tab capsule)
 * - Horizontal swipe left/right skips next/previous track with haptic snap
 * - Respects user's Glass Mini-Player setting and Dark/Light/Accent theme
 * - Skip button left of Play/Pause so Play/Pause sits closest to the right thumb
 * - Buffering ring around Play/Pause without hiding the icon
 */
import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Music2, Pause, Play, SkipForward } from 'lucide-react-native';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { usePreferences } from '../../context/PreferencesContext';
import { GlassSurface } from '../common/GlassSurface';

const SWIPE_THRESHOLD = 52;

export const MiniPlayer: React.FC = () => {
  const router = useRouter();
  const { prefs, theme } = usePreferences();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    positionMillis,
    durationMillis,
    togglePlayPause,
    playNext,
    playPrevious,
  } = useAudioPlayer();

  const translateX = useRef(new Animated.Value(0)).current;
  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;
  const playPreviousRef = useRef(playPrevious);
  playPreviousRef.current = playPrevious;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 14 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderMove: (_, gs) => {
        const clamped = Math.max(-88, Math.min(88, gs.dx * 0.72));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dx < -SWIPE_THRESHOLD || gs.vx < -0.55) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          playNextRef.current();
        } else if (gs.dx > SWIPE_THRESHOLD || gs.vx > 0.55) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          playPreviousRef.current();
        }
        Animated.spring(translateX, {
          toValue: 0,
          tension: 120,
          friction: 14,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          tension: 120,
          friction: 14,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  if (!currentTrack) return null;

  const progressRatio =
    durationMillis > 0 ? Math.min(Math.max(positionMillis / durationMillis, 0), 1) : 0;

  const innerContent = (
    <>
      <View style={styles.contentRow}>
        <TouchableOpacity
          style={styles.trackInfoContainer}
          onPress={() => router.push('/modal/player' as any)}
          activeOpacity={0.8}
        >
          {currentTrack.thumbnail ? (
            <Image
              source={{ uri: currentTrack.thumbnail }}
              style={[styles.artwork, { backgroundColor: theme.surfaceRaised }]}
              contentFit="cover"
              transition={240}
              cachePolicy="memory-disk"
            />
          ) : (
            <View
              style={[
                styles.artwork,
                styles.placeholderArtwork,
                { backgroundColor: theme.surfaceRaised },
              ]}
            >
              <Music2 size={15} color={theme.textSubdued} />
            </View>
          )}

          <View style={styles.trackInfo}>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={[styles.artist, { color: theme.textSecondary }]} numberOfLines={1}>
              {currentTrack.artist || 'Unknown Artist'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Square ergonomic ordering: Skip left of Play/Pause (Play/Pause nearest right thumb) */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={playNext}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
        >
          <SkipForward size={18} color={theme.text} fill={theme.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.playButton}
          onPress={togglePlayPause}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        >
          {isBuffering && (
            <ActivityIndicator
              size="small"
              color={theme.accent}
              style={styles.bufferingRing}
            />
          )}
          {isPlaying ? (
            <Pause size={19} color={theme.text} fill={theme.text} />
          ) : (
            <Play
              size={19}
              color={theme.text}
              fill={theme.text}
              style={{ marginLeft: 2 }}
            />
          )}
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.progressTrack,
          { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)' },
        ]}
      >
        <View
          style={[
            styles.progressFill,
            { width: `${progressRatio * 100}%`, backgroundColor: theme.accent },
          ]}
        />
      </View>
    </>
  );

  return (
    <Animated.View
      style={[styles.outerContainer, { transform: [{ translateX }] }]}
      {...panResponder.panHandlers}
    >
      {prefs.glassOnMiniPlayer ? (
        <GlassSurface style={styles.pill} borderRadius={22} strong>
          {innerContent}
        </GlassSurface>
      ) : (
        <View
          style={[
            styles.pill,
            styles.solidPill,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {innerContent}
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
  },
  pill: {
    height: 52,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.34,
    shadowRadius: 14,
  },
  solidPill: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  contentRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 2,
  },
  trackInfoContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  artwork: {
    width: 36,
    height: 36,
    borderRadius: 9,
  },
  placeholderArtwork: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackInfo: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  artist: {
    fontSize: 11.5,
    fontWeight: '400',
  },
  iconButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  bufferingRing: {
    position: 'absolute',
    transform: [{ scale: 1.15 }],
  },
  progressTrack: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 1,
  },
});
