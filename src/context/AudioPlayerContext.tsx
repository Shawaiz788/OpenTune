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
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';
import { DiscoveryService } from '../services/discovery';
import { LyricsService } from '../services/lyrics';
import { StorageService } from '../services/storage';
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

  // Actions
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

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const playerRef = useRef<YoutubeIframeRef>(null);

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

  // Real-time progress ticker when playing
  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(async () => {
        try {
          if (playerRef.current) {
            const currentTime = await playerRef.current.getCurrentTime();
            const totalDuration = await playerRef.current.getDuration();
            if (currentTime !== undefined && currentTime >= 0) {
              setPositionMillis(Math.floor(currentTime * 1000));
            }
            if (totalDuration !== undefined && totalDuration > 0) {
              setDurationMillis(Math.floor(totalDuration * 1000));
            }
          }
        } catch {
          // Ignore
        }
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying]);

  // Fetch lyrics when track changes
  const fetchLyrics = useCallback(async (track: Track) => {
    setIsLoadingLyrics(true);
    try {
      const data = await LyricsService.getLyrics(
        track.title,
        track.artist,
        track.durationSec
      );
      setLyrics(data);
    } catch {
      setLyrics({ success: false });
    } finally {
      setIsLoadingLyrics(false);
    }
  }, []);

  const fetchLyricsForCurrentTrack = useCallback(async () => {
    if (currentTrack) {
      await fetchLyrics(currentTrack);
    }
  }, [currentTrack, fetchLyrics]);

  // Handle next track logic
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
      // Auto-Radio: queue finished, dynamically fetch related tracks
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

  // Player state change handler — only sync state if it matches user intent
  const onPlayerStateChange = useCallback(
    async (state: string) => {
      if (state === 'playing') {
        // Only accept 'playing' from the player if the user actually wants to play
        if (isPlayingRef.current) {
          setIsPlaying(true);
        }
        setIsBuffering(false);
      } else if (state === 'paused') {
        // Only sync paused if the user actually wants to pause
        if (!isPlayingRef.current) {
          setIsPlaying(false);
        }
        setIsBuffering(false);
      } else if (state === 'buffering') {
        setIsBuffering(true);
      } else if (state === 'ended') {
        setIsBuffering(false);
        if (repeatModeRef.current === 'one') {
          if (playerRef.current) {
            await playerRef.current.seekTo(0, true);
          }
        } else {
          await handleNextTrack();
        }
      }
    },
    [handleNextTrack]
  );

  // Player ready handler — just mark ready, don't seekTo (which auto-resumes)
  const onPlayerReady = useCallback(() => {
    setIsBuffering(false);
  }, []);

  // Play a specific track
  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], startIndex?: number) => {
      try {
        setIsBuffering(true);
        setCurrentTrack(track);
        setPositionMillis(0);
        setIsPlaying(true);

        if (track.durationSec && track.durationSec > 0) {
          setDurationMillis(track.durationSec * 1000);
        }

        // Update Queue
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

        // Set intent ref immediately so onPlayerStateChange guards work
        isPlayingRef.current = true;

        // Save to Recently Played
        StorageService.addToRecentlyPlayed(track);

        // Fetch Lyrics
        fetchLyrics(track);
      } catch (err) {
        console.warn('Error playing track:', err);
        setIsBuffering(false);
        setIsPlaying(false);
      }
    },
    [fetchLyrics]
  );

  const pause = useCallback(async () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, []);

  const resume = useCallback(async () => {
    if (!currentTrack) return;
    isPlayingRef.current = true;
    setIsPlaying(true);
    // Seek to current position to force the player to start streaming from right spot
    if (playerRef.current) {
      try {
        playerRef.current.seekTo(Math.floor(positionMillis / 1000), true);
      } catch {
        // Ignore
      }
    }
  }, [currentTrack, positionMillis]);

  const togglePlayPause = useCallback(async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (!currentTrack) return;
      if (isPlayingRef.current) {
        await pause();
      } else {
        await resume();
      }
    } catch (err) {
      console.warn('Toggle play/pause error:', err);
    }
  }, [currentTrack, pause, resume]);

  const seekTo = useCallback(async (posMillis: number) => {
    if (playerRef.current) {
      try {
        const seconds = Math.floor(posMillis / 1000);
        await playerRef.current.seekTo(seconds, true);
        setPositionMillis(posMillis);
      } catch (err) {
        console.warn('Seek error:', err);
      }
    }
  }, []);

  const playNext = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await handleNextTrack();
  }, [handleNextTrack]);

  const playPrevious = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (positionMillis > 3000 && playerRef.current) {
      await playerRef.current.seekTo(0, true);
      setPositionMillis(0);
      return;
    }

    const q = queueRef.current;
    const idx = queueIndexRef.current;

    if (idx > 0 && q.length > 0) {
      const prevTrack = q[idx - 1];
      setQueueIndex(idx - 1);
      await playTrack(prevTrack);
    } else if (playerRef.current) {
      await playerRef.current.seekTo(0, true);
      setPositionMillis(0);
    }
  }, [positionMillis, playTrack]);

  const toggleShuffle = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShuffle((prev) => {
      const next = !prev;
      if (next && currentTrack) {
        const remaining = originalQueueRef.current.filter(
          (t) => t.id !== currentTrack.id
        );
        for (let i = remaining.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
        }
        const shuffled = [currentTrack, ...remaining];
        setQueue(shuffled);
        setQueueIndex(0);
      } else {
        setQueue(originalQueueRef.current);
        const currIdx = originalQueueRef.current.findIndex(
          (t) => t.id === currentTrack?.id
        );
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
      originalQueueRef.current = originalQueueRef.current.filter(
        (_, i) => i !== index
      );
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
    setIsPlaying(false);
    setCurrentTrack(null);
    setQueue([]);
    setQueueIndex(-1);
    setPositionMillis(0);
    setDurationMillis(1);
    setLyrics(null);
    originalQueueRef.current = [];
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

      {/* Embedded Background Audio Engine */}
      {activeVideoId ? (
        <View style={styles.hiddenPlayerContainer} pointerEvents="none">
          <YoutubePlayer
            ref={playerRef}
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
            }}
            webViewProps={{
              allowsInlineMediaPlayback: true,
              mediaPlaybackRequiresUserAction: false,
              androidLayerType: 'hardware',
              javaScriptEnabled: true,
              domStorageEnabled: true,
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
  hiddenPlayerContainer: {
    position: 'absolute',
    top: -100,
    left: -100,
    width: 1,
    height: 1,
    opacity: 0.01,
  },
});
