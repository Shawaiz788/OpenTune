import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
  StatusBar,
  Animated,
  PanResponder,
  BackHandler,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Slider from '@react-native-community/slider';
import {
  ChevronDown,
  MoreVertical,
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
  RotateCcw,
  RotateCw,
  Music2,
  ArrowDownToLine,
  Check,
} from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useDownload } from '../../context/DownloadContext';
import { SyncedLyrics } from './SyncedLyrics';
import { QueueView } from './QueueView';
import { TrackOptionsSheet } from '../common/TrackOptionsSheet';

const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');
const ARTWORK_SIZE = width - 64;

export const FullPlayer: React.FC = () => {
  const router = useRouter();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    positionMillis,
    durationMillis,
    shuffle,
    repeatMode,
    togglePlayPause,
    seekTo,
    playNext,
    playPrevious,
    toggleShuffle,
    cycleRepeat,
  } = useAudioPlayer();

  const { isLiked, toggleLike } = useLibrary();
  const { isDownloaded, isDownloading, downloadTrack, removeDownload } = useDownload();

  const [activeTab, setActiveTab] = useState<'player' | 'lyrics' | 'queue'>('player');
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const [showOptions, setShowOptions] = useState(false);

  const translateY = useRef(new Animated.Value(0)).current;
  const isClosingRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const isScrubbingRef = useRef(isScrubbing);
  isScrubbingRef.current = isScrubbing;

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.timing(translateY, {
      toValue: SCREEN_HEIGHT,
      duration: 220,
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

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Do not intercept when scrubbing the progress slider
        if (isScrubbingRef.current) return false;

        // Downward vertical swipe check: vertical movement must clearly dominate horizontal
        const isSwipeDown =
          gestureState.dy > 10 &&
          gestureState.dy > Math.abs(gestureState.dx) * 1.5;
        if (!isSwipeDown) return false;

        // On main player view, swiping down anywhere collapses
        if (activeTabRef.current === 'player') return true;

        // On lyrics or queue view, allow swipe down only from the top header / drag handle area
        return gestureState.y0 < 150;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        } else {
          translateY.setValue(0);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        // Collapse if dragged down past 120px or flicked down with velocity
        if (gestureState.dy > 120 || gestureState.vy > 0.5) {
          handleClose();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            tension: 70,
            friction: 12,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          tension: 70,
          friction: 12,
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

  if (!currentTrack) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No track currently loaded</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const liked = isLiked(currentTrack.id || currentTrack.videoId || '');
  const downloaded = isDownloaded(currentTrack.id || currentTrack.videoId || '');
  const downloading = isDownloading(currentTrack.id || currentTrack.videoId || '');

  const handleToggleDownload = async () => {
    if (downloaded) {
      await removeDownload(currentTrack.id || currentTrack.videoId || '');
    } else {
      await downloadTrack(currentTrack);
    }
  };

  // Format milliseconds to mm:ss
  const formatTime = (millis: number) => {
    const totalSeconds = Math.max(0, Math.floor(millis / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const currentPos = isScrubbing ? scrubValue : positionMillis;
  const totalDur = durationMillis > 0 ? durationMillis : 1;

  const handleSeekComplete = async (val: number) => {
    setIsScrubbing(false);
    await seekTo(val);
  };

  const handleSkip10Back = async () => {
    await seekTo(Math.max(0, positionMillis - 10000));
  };

  const handleSkip10Forward = async () => {
    await seekTo(Math.min(durationMillis, positionMillis + 10000));
  };

  return (
    <View style={styles.outerContainer}>
      <Animated.View
        style={[styles.backdrop, { opacity: backdropOpacity }]}
        pointerEvents="none"
      />

      <Animated.View
        style={[
          styles.sheet,
          {
            transform: [{ translateY }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
          <StatusBar barStyle="light-content" />

          {/* Drag Indicator Pill (Spotify style) */}
          <View style={styles.dragIndicatorContainer}>
            <View style={styles.dragIndicator} />
          </View>

          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.topIconBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <ChevronDown size={28} color={Colors.text} />
            </TouchableOpacity>

        <View style={styles.topHeaderTitleWrapper}>
          <Text style={styles.topSubhead}>PLAYING FROM SEARCH</Text>
          <Text style={styles.topMainHead} numberOfLines={1}>
            {currentTrack.album || currentTrack.artist || 'OpenTune'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => setShowOptions(true)}
          style={styles.topIconBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MoreVertical size={24} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Tab Switcher Pills */}
      <View style={styles.tabPillsRow}>
        <TouchableOpacity
          style={[styles.tabPill, activeTab === 'player' && styles.activeTabPill]}
          onPress={() => setActiveTab('player')}
        >
          <Text
            style={[
              styles.tabPillText,
              activeTab === 'player' && styles.activeTabPillText,
            ]}
          >
            Track
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabPill, activeTab === 'lyrics' && styles.activeTabPill]}
          onPress={() => setActiveTab('lyrics')}
        >
          <Text
            style={[
              styles.tabPillText,
              activeTab === 'lyrics' && styles.activeTabPillText,
            ]}
          >
            Lyrics
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabPill, activeTab === 'queue' && styles.activeTabPill]}
          onPress={() => setActiveTab('queue')}
        >
          <Text
            style={[
              styles.tabPillText,
              activeTab === 'queue' && styles.activeTabPillText,
            ]}
          >
            Queue
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Body Switcher */}
      {activeTab === 'lyrics' ? (
        <SyncedLyrics />
      ) : activeTab === 'queue' ? (
        <QueueView />
      ) : (
        /* Player View */
        <View style={styles.playerBody}>
          {/* Artwork */}
          <View style={styles.artworkContainer}>
            {currentTrack.highResThumbnail || currentTrack.thumbnail ? (
              <Image
                source={{
                  uri: currentTrack.highResThumbnail || currentTrack.thumbnail,
                }}
                style={styles.artwork}
              />
            ) : (
              <View style={[styles.artwork, styles.placeholderArtwork]}>
                <Music2 size={64} color={Colors.textSecondary} />
              </View>
            )}
          </View>

          {/* Title & Artist Row with Like */}
          <View style={styles.trackDetailsRow}>
            <View style={styles.titleArtistContainer}>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (currentTrack.artistId) {
                    router.push(`/artist/${currentTrack.artistId}` as any);
                  }
                }}
              >
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.actionButtonsContainer}>
              {/* Download Button */}
              <TouchableOpacity
                onPress={handleToggleDownload}
                style={styles.iconActionButton}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                disabled={downloading}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : downloaded ? (
                  <View style={styles.downloadedBadge}>
                    <Check size={16} color="#000000" />
                  </View>
                ) : (
                  <ArrowDownToLine size={24} color={Colors.textSecondary} />
                )}
              </TouchableOpacity>

              {/* Like Button */}
              <TouchableOpacity
                onPress={() => toggleLike(currentTrack)}
                style={styles.likeButton}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Heart
                  size={26}
                  color={liked ? Colors.heart : Colors.textSecondary}
                  fill={liked ? Colors.heart : 'transparent'}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Progress Slider */}
          <View style={styles.sliderContainer}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={totalDur}
              value={currentPos}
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
              <Text style={styles.timeText}>{formatTime(totalDur)}</Text>
            </View>
          </View>

          {/* Media Controls */}
          <View style={styles.controlsRow}>
            {/* Shuffle */}
            <TouchableOpacity
              onPress={toggleShuffle}
              style={styles.controlBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Shuffle
                size={22}
                color={shuffle ? Colors.primary : Colors.textSecondary}
              />
            </TouchableOpacity>

            {/* 10s Rewind */}
            <TouchableOpacity
              onPress={handleSkip10Back}
              style={styles.controlBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <RotateCcw size={22} color={Colors.textSecondary} />
            </TouchableOpacity>

            {/* Previous */}
            <TouchableOpacity
              onPress={playPrevious}
              style={styles.controlBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <SkipBack size={28} color={Colors.text} fill={Colors.text} />
            </TouchableOpacity>

            {/* Main Play / Pause */}
            <TouchableOpacity
              style={styles.mainPlayButton}
              onPress={togglePlayPause}
              activeOpacity={0.8}
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : isPlaying ? (
                <Pause size={30} color="#000000" fill="#000000" />
              ) : (
                <Play
                  size={30}
                  color="#000000"
                  fill="#000000"
                  style={{ marginLeft: 3 }}
                />
              )}
            </TouchableOpacity>

            {/* Next */}
            <TouchableOpacity
              onPress={playNext}
              style={styles.controlBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <SkipForward size={28} color={Colors.text} fill={Colors.text} />
            </TouchableOpacity>

            {/* 10s Forward */}
            <TouchableOpacity
              onPress={handleSkip10Forward}
              style={styles.controlBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <RotateCw size={22} color={Colors.textSecondary} />
            </TouchableOpacity>

            {/* Repeat */}
            <TouchableOpacity
              onPress={cycleRepeat}
              style={styles.controlBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {repeatMode === 'one' ? (
                <Repeat1 size={22} color={Colors.primary} />
              ) : (
                <Repeat
                  size={22}
                  color={
                    repeatMode === 'all' ? Colors.primary : Colors.textSecondary
                  }
                />
              )}
            </TouchableOpacity>
          </View>

          {/* Bottom Bar Controls */}
          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={styles.bottomBarBtn}
              onPress={() => setActiveTab('lyrics')}
            >
              <Mic2 size={20} color={Colors.textSecondary} />
              <Text style={styles.bottomBarText}>Lyrics</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarBtn}
              onPress={() => setActiveTab('queue')}
            >
              <ListMusic size={20} color={Colors.textSecondary} />
              <Text style={styles.bottomBarText}>Queue</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Track Options Sheet */}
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
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  sheet: {
    flex: 1,
    backgroundColor: '#121212',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: 'hidden',
  },
  dragIndicatorContainer: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 2,
  },
  dragIndicator: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topIconBtn: {
    padding: 6,
  },
  topHeaderTitleWrapper: {
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  topSubhead: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  topMainHead: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  tabPillsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabPill: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 4,
  },
  activeTabPill: {
    backgroundColor: '#FFFFFF',
  },
  tabPillText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  activeTabPillText: {
    color: '#000000',
    fontWeight: '700',
  },
  playerBody: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  artworkContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  artwork: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: 12,
    backgroundColor: Colors.cardHover,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
  },
  placeholderArtwork: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleArtistContainer: {
    flex: 1,
    marginRight: 16,
  },
  trackTitle: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  trackArtist: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionButton: {
    padding: 6,
  },
  downloadedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likeButton: {
    padding: 6,
  },
  sliderContainer: {
    marginVertical: 8,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  timeLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: -8,
  },
  timeText: {
    color: Colors.textSubdued,
    fontSize: 12,
    fontWeight: '500',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  controlBtn: {
    padding: 6,
  },
  mainPlayButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
  },
  bottomBarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  bottomBarText: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginLeft: 6,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    color: Colors.text,
    fontSize: 16,
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  backButtonText: {
    color: '#000',
    fontWeight: '700',
  },
});
