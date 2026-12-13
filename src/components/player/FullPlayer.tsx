/**
 * FullPlayer — Single-Subject Ambient Artwork Experience (Square-inspired)
 * - Uses AmbientArtworkBackdrop ONLY when enabled in Appearance settings (falls back to flat ground)
 * - Living Album Cover (26px corners): breathes 0.90x <-> 1.0x on play/pause + swipe-to-skip
 * - Interactive Quality Pill + Anti-bounce seek bar + Clean neutral controls (no hardcoded purple!)
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  PanResponder,
  BackHandler,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Slider from '@react-native-community/slider';
import {
  ChevronDown,
  MoreHorizontal,
  Heart,
  Shuffle,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Repeat,
  Repeat1,
  Mic2,
  ListMusic,
  Music2,
  ArrowDownToLine,
  Check,
  RefreshCw,
  Waves,
} from 'lucide-react-native';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useDownload } from '../../context/DownloadContext';
import { usePreferences } from '../../context/PreferencesContext';
import { AudioQualityPreference } from '../../services/bandwidth-watch';
import { AmbientArtworkBackdrop } from '../common/AmbientArtworkBackdrop';
import { SyncedLyrics } from './SyncedLyrics';
import { QueueView } from './QueueView';
import { TrackOptionsSheet } from '../common/TrackOptionsSheet';

const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');
const ARTWORK_SIZE = Math.min(width - 52, 340);
const QUALITY_CYCLE: AudioQualityPreference[] = ['auto', 'high', 'medium', 'low'];

export const FullPlayer: React.FC = () => {
  const router = useRouter();
  const { prefs, theme } = usePreferences();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    positionMillis,
    durationMillis,
    shuffle,
    repeatMode,
    streamBadge,
    audioQuality,
    playbackError,
    togglePlayPause,
    seekTo,
    playNext,
    playPrevious,
    toggleShuffle,
    cycleRepeat,
    setAudioQuality,
    retryCurrentTrack,
  } = useAudioPlayer();

  const { isLiked, toggleLike } = useLibrary();
  const { isDownloaded, isDownloading, downloadTrack, removeDownload } = useDownload();

  const [activeTab, setActiveTab] = useState<'player' | 'lyrics' | 'queue'>('player');
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const [pendingSeekMs, setPendingSeekMs] = useState<number | null>(null);
  const pendingSeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showOptions, setShowOptions] = useState(false);

  const translateY = useRef(new Animated.Value(0)).current;
  const coverScale = useRef(new Animated.Value(isPlaying ? 1 : 0.9)).current;
  const coverDragX = useRef(new Animated.Value(0)).current;
  const vinylSpin = useRef(new Animated.Value(0)).current;
  const vinylAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const isClosingRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const isScrubbingRef = useRef(isScrubbing);
  isScrubbingRef.current = isScrubbing;
  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;
  const playPreviousRef = useRef(playPrevious);
  playPreviousRef.current = playPrevious;

  useEffect(() => {
    Animated.spring(coverScale, {
      toValue: isPlaying ? 1 : 0.9,
      tension: 65,
      friction: 11,
      useNativeDriver: true,
    }).start();
  }, [isPlaying, coverScale]);

  // Smooth continuous vinyl spin when Player Cover Style === 'vinyl'
  useEffect(() => {
    if (prefs.playerCoverStyle === 'vinyl' && isPlaying) {
      vinylSpin.setValue(0);
      vinylAnimRef.current = Animated.loop(
        Animated.timing(vinylSpin, {
          toValue: 1,
          duration: 18000,
          useNativeDriver: true,
        })
      );
      vinylAnimRef.current.start();
    } else {
      vinylAnimRef.current?.stop();
    }
    return () => {
      vinylAnimRef.current?.stop();
    };
  }, [prefs.playerCoverStyle, isPlaying, vinylSpin]);

  const vinylRotate = vinylSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  useEffect(() => {
    if (pendingSeekMs !== null && Math.abs(positionMillis - pendingSeekMs) < 1600) {
      setPendingSeekMs(null);
      if (pendingSeekTimerRef.current) {
        clearTimeout(pendingSeekTimerRef.current);
        pendingSeekTimerRef.current = null;
      }
    }
  }, [positionMillis, pendingSeekMs]);

  useEffect(() => {
    return () => {
      if (pendingSeekTimerRef.current) clearTimeout(pendingSeekTimerRef.current);
    };
  }, []);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.timing(translateY, {
      toValue: SCREEN_HEIGHT,
      duration: 210,
      useNativeDriver: true,
    }).start(() => {
      router.back();
    });
  }, [router, translateY]);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => backHandler.remove();
  }, [handleClose]);

  const sheetPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) => {
        if (isScrubbingRef.current) return false;
        const isSwipeDown = gs.dy > 12 && gs.dy > Math.abs(gs.dx) * 1.6;
        if (!isSwipeDown) return false;
        if (activeTabRef.current === 'player') return true;
        return gs.y0 < 150;
      },
      onPanResponderMove: (_, gs) => {
        translateY.setValue(gs.dy > 0 ? gs.dy : 0);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dy > 120 || gs.vy > 0.5) {
          handleClose();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            tension: 75,
            friction: 12,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          tension: 75,
          friction: 12,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const coverPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 16 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderMove: (_, gs) => {
        coverDragX.setValue(gs.dx * 0.78);
      },
      onPanResponderRelease: (_, gs) => {
        const threshold = width * 0.22;
        if (gs.dx < -threshold || gs.vx < -0.6) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          playNextRef.current();
        } else if (gs.dx > threshold || gs.vx > 0.6) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          playPreviousRef.current();
        }
        Animated.spring(coverDragX, {
          toValue: 0,
          tension: 90,
          friction: 13,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(coverDragX, {
          toValue: 0,
          tension: 90,
          friction: 13,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const backdropOpacity = translateY.interpolate({
    inputRange: [0, SCREEN_HEIGHT * 0.6],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const coverOpacity = coverDragX.interpolate({
    inputRange: [-width * 0.45, 0, width * 0.45],
    outputRange: [0.45, 1, 0.45],
    extrapolate: 'clamp',
  });

  if (!currentTrack) {
    return (
      <SafeAreaView style={styles.emptyScreen} edges={['top', 'bottom']}>
        <Text style={styles.emptyText}>No track currently loaded</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const liked = isLiked(currentTrack.id || currentTrack.videoId || '');
  const downloaded = isDownloaded(currentTrack.id || currentTrack.videoId || '');
  const downloading = isDownloading(currentTrack.id || currentTrack.videoId || '');
  const artworkUri = currentTrack.highResThumbnail || currentTrack.thumbnail;
  const isVinyl = prefs.playerCoverStyle === 'vinyl';
  const coverRadius = isVinyl
    ? ARTWORK_SIZE / 2
    : prefs.playerCoverStyle === 'square'
    ? 6
    : theme.cardRadius;

  const handleToggleDownload = async () => {
    if (downloaded) {
      await removeDownload(currentTrack.id || currentTrack.videoId || '');
    } else {
      await downloadTrack(currentTrack);
    }
  };

  const handleCycleQuality = () => {
    const idx = QUALITY_CYCLE.indexOf(audioQuality);
    const next = QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length];
    setAudioQuality(next);
  };

  const formatTime = (millis: number) => {
    const totalSeconds = Math.max(0, Math.floor(millis / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const currentPos = isScrubbing
    ? scrubValue
    : pendingSeekMs !== null
    ? pendingSeekMs
    : positionMillis;
  const totalDur = durationMillis > 0 ? durationMillis : 1;

  const handleSeekComplete = async (val: number) => {
    setIsScrubbing(false);
    setPendingSeekMs(val);
    if (pendingSeekTimerRef.current) clearTimeout(pendingSeekTimerRef.current);
    pendingSeekTimerRef.current = setTimeout(() => {
      setPendingSeekMs(null);
    }, 1800);
    await seekTo(val);
  };

  // Player always renders on rich dark cinema ground so artwork & lyrics stay high-contrast
  const playerGround = prefs.pureBlack ? '#000000' : '#0A0A0C';
  const activeAccent = theme.isDark ? theme.accent : '#FFFFFF';

  return (
    <View style={styles.outerContainer}>
      <Animated.View
        style={[styles.dimBackdrop, { opacity: backdropOpacity }]}
        pointerEvents="none"
      />

      <Animated.View
        style={[
          styles.sheet,
          { backgroundColor: playerGround, transform: [{ translateY }] },
        ]}
        {...sheetPanResponder.panHandlers}
      >
        {prefs.showAmbientPlayerBackdrop && (
          <AmbientArtworkBackdrop
            imageUrl={artworkUri}
            intensity="full"
            groundColor={playerGround}
          />
        )}

        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
          <StatusBar barStyle="light-content" />

          <View style={styles.dragIndicatorContainer}>
            <View style={styles.dragIndicator} />
          </View>

          <View style={styles.topBar}>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.glassCircleBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ChevronDown size={22} color="#F7F8FA" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.qualityPill}
              onPress={handleCycleQuality}
              activeOpacity={0.75}
            >
              <Waves size={12} color={activeAccent} />
              <Text style={styles.qualityPillText}>
                {streamBadge} · {audioQuality.toUpperCase()}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowOptions(true)}
              style={styles.glassCircleBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MoreHorizontal size={22} color="#F7F8FA" />
            </TouchableOpacity>
          </View>

          <View style={styles.stageSwitcherWrap}>
            <View style={styles.stageSwitcher}>
              {(['player', 'lyrics', 'queue'] as const).map((tab) => {
                const active = activeTab === tab;
                const label =
                  tab === 'player' ? 'Now Playing' : tab === 'lyrics' ? 'Lyrics' : 'Up Next';
                return (
                  <TouchableOpacity
                    key={tab}
                    style={[styles.stagePill, active && styles.stagePillActive]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setActiveTab(tab);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.stagePillText, active && styles.stagePillTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {activeTab === 'lyrics' ? (
            <SyncedLyrics />
          ) : activeTab === 'queue' ? (
            <QueueView />
          ) : (
            <View style={styles.playerBody}>
              <View style={styles.artworkStage} {...coverPanResponder.panHandlers}>
                <Animated.View
                  style={[
                    styles.artworkShadowWrap,
                    {
                      borderRadius: coverRadius,
                      opacity: coverOpacity,
                      transform: [
                        { scale: coverScale },
                        { translateX: coverDragX },
                        ...(isVinyl ? [{ rotate: vinylRotate }] : []),
                      ],
                    },
                  ]}
                >
                  {artworkUri ? (
                    <Image
                      source={{ uri: artworkUri }}
                      style={[styles.artwork, { borderRadius: coverRadius }]}
                      contentFit="cover"
                      transition={380}
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <View
                      style={[
                        styles.artwork,
                        styles.placeholderArtwork,
                        { borderRadius: coverRadius },
                      ]}
                    >
                      <Music2 size={64} color="rgba(255,255,255,0.4)" />
                    </View>
                  )}
                  {isVinyl && (
                    <View pointerEvents="none" style={styles.vinylSpindle}>
                      <View style={styles.vinylSpindleCore} />
                    </View>
                  )}
                </Animated.View>
              </View>

              <View style={styles.trackCapsule}>
                <View style={styles.titleArtistContainer}>
                  <Text
                    style={[styles.trackTitle, { fontSize: 20 * theme.fontScale }]}
                    numberOfLines={1}
                  >
                    {currentTrack.title}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (currentTrack.artistId) {
                        handleClose();
                        setTimeout(() => {
                          router.push(`/artist/${currentTrack.artistId}` as any);
                        }, 230);
                      }
                    }}
                  >
                    <Text
                      style={[styles.trackArtist, { fontSize: 14.5 * theme.fontScale }]}
                      numberOfLines={1}
                    >
                      {currentTrack.artist || 'Unknown Artist'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.actionButtonsContainer}>
                  <TouchableOpacity
                    onPress={handleToggleDownload}
                    style={[
                      styles.actionCircleBtn,
                      downloaded && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
                    ]}
                    disabled={downloading}
                  >
                    {downloading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : downloaded ? (
                      <Check size={17} color="#0A0A0C" strokeWidth={2.8} />
                    ) : (
                      <ArrowDownToLine size={18} color="#F7F8FA" />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => toggleLike(currentTrack)}
                    style={[styles.actionCircleBtn, liked && styles.likedCircle]}
                  >
                    <Heart
                      size={19}
                      color={liked ? '#FF4D6D' : '#F7F8FA'}
                      fill={liked ? '#FF4D6D' : 'transparent'}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {playbackError && (
                <TouchableOpacity style={styles.errorBanner} onPress={retryCurrentTrack}>
                  <RefreshCw size={14} color="#FFFFFF" />
                  <Text style={styles.errorBannerText}>Stream interrupted · Tap to reload</Text>
                </TouchableOpacity>
              )}

              <View style={styles.sliderContainer}>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={totalDur}
                  value={Math.min(currentPos, totalDur)}
                  minimumTrackTintColor="#FFFFFF"
                  maximumTrackTintColor="rgba(255, 255, 255, 0.2)"
                  thumbTintColor="#FFFFFF"
                  onValueChange={(val) => {
                    setIsScrubbing(true);
                    setScrubValue(val);
                  }}
                  onSlidingComplete={handleSeekComplete}
                />
                <View style={styles.timeLabelsRow}>
                  <Text style={styles.timeText}>{formatTime(currentPos)}</Text>
                  <Text style={styles.timeText}>
                    -{formatTime(Math.max(0, totalDur - currentPos))}
                  </Text>
                </View>
              </View>

              <View style={styles.controlsRow}>
                <TouchableOpacity
                  onPress={toggleShuffle}
                  style={styles.secondaryControlBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Shuffle
                    size={20}
                    color={shuffle ? activeAccent : 'rgba(247, 248, 250, 0.56)'}
                  />
                  {shuffle && (
                    <View style={[styles.activeDot, { backgroundColor: activeAccent }]} />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={playPrevious}
                  style={styles.skipBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <SkipBack size={30} color="#F7F8FA" fill="#F7F8FA" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.mainPlayButton}
                  onPress={togglePlayPause}
                  activeOpacity={0.85}
                >
                  {isBuffering ? (
                    <ActivityIndicator size="small" color="#0A0A0C" />
                  ) : isPlaying ? (
                    <Pause size={30} color="#0A0A0C" fill="#0A0A0C" />
                  ) : (
                    <Play
                      size={30}
                      color="#0A0A0C"
                      fill="#0A0A0C"
                      style={{ marginLeft: 3 }}
                    />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={playNext}
                  style={styles.skipBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <SkipForward size={30} color="#F7F8FA" fill="#F7F8FA" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={cycleRepeat}
                  style={styles.secondaryControlBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {repeatMode === 'one' ? (
                    <Repeat1 size={20} color={activeAccent} />
                  ) : (
                    <Repeat
                      size={20}
                      color={
                        repeatMode === 'all' ? activeAccent : 'rgba(247, 248, 250, 0.56)'
                      }
                    />
                  )}
                  {repeatMode !== 'off' && (
                    <View style={[styles.activeDot, { backgroundColor: activeAccent }]} />
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.bottomBar}>
                <TouchableOpacity
                  style={styles.bottomGlassChip}
                  onPress={() => setActiveTab('lyrics')}
                  activeOpacity={0.75}
                >
                  <Mic2 size={15} color="rgba(247, 248, 250, 0.72)" />
                  <Text style={styles.bottomBarText}>Lyrics</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.bottomGlassChip}
                  onPress={() => setActiveTab('queue')}
                  activeOpacity={0.75}
                >
                  <ListMusic size={15} color="rgba(247, 248, 250, 0.72)" />
                  <Text style={styles.bottomBarText}>Up Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <TrackOptionsSheet
            track={currentTrack}
            visible={showOptions}
            onClose={() => setShowOptions(false)}
          />
        </SafeAreaView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  dimBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.74)',
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  container: {
    flex: 1,
  },
  dragIndicatorContainer: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  dragIndicator: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  glassCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qualityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  qualityPillText: {
    color: '#F7F8FA',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  stageSwitcherWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  stageSwitcher: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  stagePill: {
    paddingVertical: 6,
    paddingHorizontal: 15,
    borderRadius: 999,
  },
  stagePillActive: {
    backgroundColor: '#FFFFFF',
  },
  stagePillText: {
    color: 'rgba(247, 248, 250, 0.65)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  stagePillTextActive: {
    color: '#0A0A0C',
    fontWeight: '700',
  },
  playerBody: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  artworkStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  artworkShadowWrap: {
    elevation: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.6,
    shadowRadius: 28,
  },
  artwork: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    backgroundColor: '#1B1B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  placeholderArtwork: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinylSpindle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 58,
    height: 58,
    marginLeft: -29,
    marginTop: -29,
    borderRadius: 29,
    backgroundColor: 'rgba(10, 10, 12, 0.78)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinylSpindleCore: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0A0A0C',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  trackCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  titleArtistContainer: {
    flex: 1,
    marginRight: 12,
  },
  trackTitle: {
    color: '#F7F8FA',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.45,
    marginBottom: 2,
  },
  trackArtist: {
    color: 'rgba(247, 248, 250, 0.68)',
    fontSize: 14.5,
    fontWeight: '500',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  likedCircle: {
    backgroundColor: 'rgba(255, 77, 109, 0.18)',
    borderColor: 'rgba(255, 77, 109, 0.36)',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.24)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  errorBannerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  sliderContainer: {
    marginTop: 4,
  },
  slider: {
    width: '100%',
    height: 36,
  },
  timeLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: -6,
  },
  timeText: {
    color: 'rgba(247, 248, 250, 0.64)',
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginVertical: 6,
  },
  secondaryControlBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  skipBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainPlayButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 4,
  },
  bottomGlassChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  bottomBarText: {
    color: '#F7F8FA',
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyScreen: {
    flex: 1,
    backgroundColor: '#0A0A0C',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    color: '#F7F8FA',
    fontSize: 16,
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
  },
  backButtonText: {
    color: '#0A0A0C',
    fontWeight: '700',
  },
});
