/**
 * Global Audio Playback Context & Engine
 * Supports background audio streaming, queue management, lyrics, and persistent state
 */
import * as Haptics from 'expo-haptics';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { setAudioModeAsync, createAudioPlayer, AudioPlayer } from 'expo-audio';
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';
import { DiscoveryService } from '../services/discovery';
import { LyricsService } from '../services/lyrics';
import { StorageService } from '../services/storage';
import { StreamingService } from '../services/streaming';
import { LyricsData, RepeatMode, Track } from '../types/music';

interface AudioPlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  positionMillis: number;
  durationMillis: number;
  queue: Track[];
  queueIndex: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  lyrics: LyricsData | null;
  isLoadingLyrics: boolean;
  playTrack: (track: Track, newQueue?: Track[], startIndex?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seekTo: (positionMillis: number) => Promise<void>;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  stopTrack: () => void;
  fetchLyricsForCurrentTrack: () => Promise<void>;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | null>(null);

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Native expo-audio player instance (persists in background with lock screen & notification controls)
  const nativePlayerRef = useRef<AudioPlayer | null>(null);
  const ytRef = useRef<YoutubeIframeRef>(null);

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [positionMillis, setPositionMillis] = useState<number>(0);
  const [durationMillis, setDurationMillis] = useState<number>(1);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState<boolean>(false);
  const [usingNativePlayer, setUsingNativePlayer] = useState<boolean>(true);

  // Sync refs
  const originalQueueRef = useRef<Track[]>([]);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  repeatModeRef.current = repeatMode;
  const queueRef = useRef<Track[]>(queue);
  queueRef.current = queue;
  const queueIndexRef = useRef<number>(queueIndex);
  queueIndexRef.current = queueIndex;
  const currentTrackRef = useRef<Track | null>(currentTrack);
  currentTrackRef.current = currentTrack;
  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;
  const positionMillisRef = useRef<number>(positionMillis);
  positionMillisRef.current = positionMillis;
  const usingNativePlayerRef = useRef<boolean>(usingNativePlayer);
  usingNativePlayerRef.current = usingNativePlayer;

  const fetchLyrics = useCallback(async (track: Track) => {
    setIsLoadingLyrics(true);
    try {
      const data = await LyricsService.getLyrics(track.title, track.artist, track.durationSec);
      setLyrics(data);
    } catch {
      setLyrics({ success: false });
    } finally {
      setIsLoadingLyrics(false);
    }
  }, []);

  const fetchLyricsForCurrentTrack = useCallback(async () => {
    if (currentTrack) await fetchLyrics(currentTrack);
  }, [currentTrack, fetchLyrics]);

  const handleNextTrack = useCallback(async () => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (idx + 1 < q.length) {
      const nextTrack = q[idx + 1];
      setQueueIndex(idx + 1);
      await playTrack(nextTrack);
    } else if (repeatModeRef.current === 'all' && q.length > 0) {
      setQueueIndex(0);
      await playTrack(q[0]);
    } else if (currentTrackRef.current) {
      const radioTracks = await DiscoveryService.getRadioTracks(
        currentTrackRef.current.videoId || currentTrackRef.current.id
      );
      if (radioTracks.length > 0) {
        const updatedQueue = [...q, ...radioTracks];
        setQueue(updatedQueue);
        setQueueIndex(idx + 1);
        await playTrack(radioTracks[0]);
      }
    }
  }, []);

  // Initialize native background audio mode & create persistent expo-audio player
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      shouldRouteThroughEarpiece: false,
    }).catch((err) => {
      console.warn('Failed to set audio mode:', err);
    });

    try {
      if (!nativePlayerRef.current) {
        const player = createAudioPlayer(null, {
          updateInterval: 500,
        });
        nativePlayerRef.current = player;

        // Subscribe to real-time playback updates from native ExoPlayer / AVPlayer
        player.addListener('playbackStatusUpdate', (status) => {
          if (status.currentTime !== undefined && status.currentTime >= 0) {
            setPositionMillis(Math.floor(status.currentTime * 1000));
          }
          if (status.duration !== undefined && status.duration > 0) {
            setDurationMillis(Math.floor(status.duration * 1000));
          }
          setIsPlaying(status.playing);
          setIsBuffering(status.isBuffering);

          if (status.didJustFinish) {
            if (repeatModeRef.current === 'one') {
              player.seekTo(0);
              player.play();
            } else {
              handleNextTrack();
            }
          }
        });
      }
    } catch (e) {
      console.warn('Failed to initialize native audio player:', e);
    }

    return () => {
      if (nativePlayerRef.current) {
        try {
          nativePlayerRef.current.clearLockScreenControls();
          nativePlayerRef.current.remove();
        } catch { /* ignore */ }
      }
    };
  }, [handleNextTrack]);

  // Fallback webview player position poller (only active if YouTube iframe is used)
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isPlaying && !usingNativePlayer) {
      interval = setInterval(async () => {
        try {
          if (ytRef.current) {
            const cur = await ytRef.current.getCurrentTime();
            const dur = await ytRef.current.getDuration();
            if (cur !== undefined && cur >= 0) setPositionMillis(Math.floor(cur * 1000));
            if (dur !== undefined && dur > 0) setDurationMillis(Math.floor(dur * 1000));
          }
        } catch { /* ignore */ }
      }, 500);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [isPlaying, usingNativePlayer]);

  const onPlayerStateChange = useCallback(
    async (state: string) => {
      if (usingNativePlayerRef.current) return;
      if (state === 'playing') {
        setIsPlaying(true);
        setIsBuffering(false);
      } else if (state === 'paused') {
        setIsPlaying(false);
        setIsBuffering(false);
      } else if (state === 'buffering') {
        setIsBuffering(true);
      } else if (state === 'ended') {
        setIsBuffering(false);
        if (repeatModeRef.current === 'one') {
          if (ytRef.current) { try { await ytRef.current.seekTo(0, true); } catch { /* ignore */ } }
        } else {
          await handleNextTrack();
        }
      }
    },
    [handleNextTrack]
  );

  const onPlayerReady = useCallback(() => {
    setIsBuffering(false);
  }, []);

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], startIndex?: number) => {
      try {
        setIsBuffering(true);
        setCurrentTrack(track);
        setPositionMillis(0);
        isPlayingRef.current = true;
        setIsPlaying(true);

        if (track.durationSec && track.durationSec > 0) {
          setDurationMillis(track.durationSec * 1000);
        }

        if (newQueue && newQueue.length > 0) {
          originalQueueRef.current = newQueue;
          setQueue(newQueue);
          const index =
            startIndex !== undefined
              ? startIndex
              : newQueue.findIndex((t) => t.id === track.id);
          setQueueIndex(index >= 0 ? index : 0);
        } else if (!queueRef.current.some((t) => t.id === track.id)) {
          const updated = [...queueRef.current, track];
          setQueue(updated);
          setQueueIndex(updated.length - 1);
        }

        StorageService.addToRecentlyPlayed(track);
        fetchLyrics(track);

        // Resolve audio source: local offline file or proxied stream
        let streamUrl = track.localAudioUri;
        if (!streamUrl) {
          const streamInfo = await StreamingService.getAudioStream(track.videoId || track.id);
          if (streamInfo?.url) {
            streamUrl = streamInfo.url;
          }
        }

        if (streamUrl && nativePlayerRef.current) {
          setUsingNativePlayer(true);
          nativePlayerRef.current.replace({ uri: streamUrl });
          nativePlayerRef.current.play();
          nativePlayerRef.current.setActiveForLockScreen(
            true,
            {
              title: track.title || 'Track',
              artist: track.artist || 'Artist',
              albumTitle: 'OpenTune',
              artworkUrl: track.highResThumbnail || track.thumbnail,
            },
            {
              showSeekBackward: true,
              showSeekForward: true,
            }
          );
        } else {
          setUsingNativePlayer(false);
        }
      } catch (err) {
        console.warn('Error playing track:', err);
        setIsBuffering(false);
        setIsPlaying(false);
        setUsingNativePlayer(false);
      }
    },
    [fetchLyrics]
  );

  const pause = useCallback(async () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (usingNativePlayerRef.current && nativePlayerRef.current) {
      nativePlayerRef.current.pause();
    }
  }, []);

  const resume = useCallback(async () => {
    if (!currentTrackRef.current) return;
    isPlayingRef.current = true;
    setIsPlaying(true);
    if (usingNativePlayerRef.current && nativePlayerRef.current) {
      nativePlayerRef.current.play();
    }
  }, []);

  const togglePlayPause = useCallback(async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (!currentTrackRef.current) return;
      if (isPlayingRef.current) {
        await pause();
      } else {
        await resume();
      }
    } catch (err) {
      console.warn('Toggle play/pause error:', err);
    }
  }, [pause, resume]);

  const seekTo = useCallback(async (posMillis: number) => {
    const seconds = Math.floor(posMillis / 1000);
    setPositionMillis(posMillis);
    if (usingNativePlayerRef.current && nativePlayerRef.current) {
      await nativePlayerRef.current.seekTo(seconds);
    } else if (ytRef.current) {
      try { await ytRef.current.seekTo(seconds, true); } catch { /* ignore */ }
    }
  }, []);

  const playNext = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await handleNextTrack();
  }, [handleNextTrack]);

  const playPrevious = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (positionMillisRef.current > 3000) {
      if (usingNativePlayerRef.current && nativePlayerRef.current) {
        await nativePlayerRef.current.seekTo(0);
      } else if (ytRef.current) {
        try { await ytRef.current.seekTo(0, true); } catch { /* ignore */ }
      }
      setPositionMillis(0);
      return;
    }
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (idx > 0 && q.length > 0) {
      setQueueIndex(idx - 1);
      await playTrack(q[idx - 1]);
    } else {
      if (usingNativePlayerRef.current && nativePlayerRef.current) {
        await nativePlayerRef.current.seekTo(0);
      } else if (ytRef.current) {
        try { await ytRef.current.seekTo(0, true); } catch { /* ignore */ }
      }
      setPositionMillis(0);
    }
  }, [playTrack]);

  const toggleShuffle = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShuffle((prev) => {
      const next = !prev;
      if (next && currentTrack) {
        const remaining = originalQueueRef.current.filter((t) => t.id !== currentTrack.id);
        for (let i = remaining.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
        }
        setQueue([currentTrack, ...remaining]);
        setQueueIndex(0);
      } else {
        setQueue(originalQueueRef.current);
        const currIdx = originalQueueRef.current.findIndex((t) => t.id === currentTrack?.id);
        setQueueIndex(currIdx >= 0 ? currIdx : 0);
      }
      return next;
    });
  }, [currentTrack]);

  const cycleRepeat = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const addToQueue = useCallback((track: Track) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setQueue((prev) => [...prev, track]);
    originalQueueRef.current = [...originalQueueRef.current, track];
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      originalQueueRef.current = originalQueueRef.current.filter((_, i) => i !== index);
      return updated;
    });
  }, []);

  const clearQueue = useCallback(() => {
    if (currentTrack) {
      setQueue([currentTrack]);
      setQueueIndex(0);
      originalQueueRef.current = [currentTrack];
    } else {
      setQueue([]);
      setQueueIndex(-1);
      originalQueueRef.current = [];
    }
  }, [currentTrack]);

  const stopTrack = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setCurrentTrack(null);
    setQueue([]);
    setQueueIndex(-1);
    setPositionMillis(0);
    setDurationMillis(1);
    setLyrics(null);
    originalQueueRef.current = [];
    if (nativePlayerRef.current) {
      try {
        nativePlayerRef.current.clearLockScreenControls();
        nativePlayerRef.current.pause();
      } catch { /* ignore */ }
    }
  }, []);

  const activeVideoId = currentTrack?.videoId || currentTrack?.id || '';

  return (
    <AudioPlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        isBuffering,
        positionMillis,
        durationMillis,
        queue,
        queueIndex,
        shuffle,
        repeatMode,
        lyrics,
        isLoadingLyrics,
        playTrack,
        togglePlayPause,
        pause,
        resume,
        seekTo,
        playNext,
        playPrevious,
        toggleShuffle,
        cycleRepeat,
        addToQueue,
        removeFromQueue,
        clearQueue,
        stopTrack,
        fetchLyricsForCurrentTrack,
      }}
    >
      {children}

      {/* Fallback YouTube iframe webview if native stream is unavailable */}
      {!usingNativePlayer && activeVideoId ? (
        <View style={styles.hiddenPlayer} pointerEvents="none">
          <YoutubePlayer
            ref={ytRef}
            height={1}
            width={1}
            play={isPlaying}
            videoId={activeVideoId}
            onReady={onPlayerReady}
            onChangeState={onPlayerStateChange}
            initialPlayerParams={{
              controls: false,
              modestbranding: true,
              preventFullScreen: true,
              showClosedCaptions: false,
              playsinline: true,
            }}
            webViewProps={{
              allowsInlineMediaPlayback: true,
              mediaPlaybackRequiresUserAction: false,
              androidLayerType: 'hardware',
              javaScriptEnabled: true,
              domStorageEnabled: true,
              allowsBackgroundMediaPlayback: true,
              automaticallyAdjustContentInsets: false,
            }}
          />
        </View>
      ) : null}
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = () => {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error('useAudioPlayer must be used within an AudioPlayerProvider');
  }
  return context;
};

const styles = StyleSheet.create({
  hiddenPlayer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 1,
    height: 1,
    opacity: 0.001,
    zIndex: -9999,
  },
});
