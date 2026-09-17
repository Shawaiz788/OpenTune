/**
 * Global Audio Playback Context & Engine
 * 100% Native expo-audio (ExoPlayer on Android / AVPlayer on iOS)
 * Full background playback, lock screen controls, queue management, lyrics, and offline support
 */
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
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
import { DownloadService } from '../services/download';
import { LyricsService } from '../services/lyrics';
import { StorageService } from '../services/storage';
import { StreamingService } from '../services/streaming';
import { ApiCache } from '../services/cache';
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
  // Native audio player reference (ExoPlayer on Android / AVPlayer on iOS)
  const playerRef = useRef<AudioPlayer | null>(null);
  // YouTube player ref for tracks not on Saavn CDN (e.g. YouTube-exclusive songs like "Pal Pal")
  const ytRef = useRef<YoutubeIframeRef>(null);
  const activePlayerType = useRef<'native' | 'youtube' | null>(null);
  const playSessionRef = useRef<number>(0);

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
  const [activeVideoId, setActiveVideoId] = useState<string>('');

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

  // Initialize native audio session for background playback
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      shouldRouteThroughEarpiece: false,
    }).catch((err) => {
      console.warn('Failed to set audio mode:', err);
    });

    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.clearLockScreenControls();
          playerRef.current.pause();
          playerRef.current.remove();
          playerRef.current = null;
        } catch { /* ignore */ }
      }
    };
  }, []);

  // Poll playback progress when running in YouTube player fallback mode
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (activePlayerType.current === 'youtube' && isPlaying) {
      interval = setInterval(async () => {
        try {
          if (ytRef.current) {
            const cur = await ytRef.current.getCurrentTime();
            const dur = await ytRef.current.getDuration();
            if (cur !== undefined && cur >= 0) {
              setPositionMillis(Math.floor(cur * 1000));
            }
            if (dur !== undefined && dur > 0) {
              setDurationMillis(Math.floor(dur * 1000));
            }
          }
        } catch { /* ignore */ }
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, activeVideoId]);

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

    if (idx >= 0 && idx + 1 < q.length) {
      const nextTrack = q[idx + 1];
      await playTrack(nextTrack, q, idx + 1);
    } else if (repeatModeRef.current === 'all' && q.length > 0) {
      await playTrack(q[0], q, 0);
    } else {
      // Auto-generate recommendations so next track ALWAYS works seamlessly!
      const current = currentTrackRef.current;
      const radioTracks = await DiscoveryService.getRadioTracks(
        current?.videoId || current?.id,
        current?.title,
        current?.artist
      );
      const filtered = radioTracks.filter((t) => !q.some((existing) => existing.id === t.id));
      if (filtered.length > 0) {
        const updatedQueue = [...q, ...filtered];
        await playTrack(filtered[0], updatedQueue, q.length);
      } else if (q.length > 0) {
        await playTrack(q[0], q, 0);
      }
    }
  }, []);

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], startIndex?: number) => {
      // 1. Immediately increment session ID and synchronously pause/remove existing player
      const sessionId = ++playSessionRef.current;

      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.clearLockScreenControls();
          playerRef.current.remove();
          playerRef.current = null;
        } catch { /* ignore */ }
      }

      try {
        // Immediately update current track for 0ms instant feedback in MiniPlayer & lists
        setCurrentTrack(track);
        setIsBuffering(true);
        setPositionMillis(0);
        isPlayingRef.current = true;
        setIsPlaying(true);

        if (track.durationSec && track.durationSec > 0) {
          setDurationMillis(track.durationSec * 1000);
        }

        // Queue synchronization
        if (newQueue && newQueue.length > 0) {
          originalQueueRef.current = newQueue;
          setQueue(newQueue);
          queueRef.current = newQueue;
          const index =
            startIndex !== undefined
              ? startIndex
              : newQueue.findIndex((t) => t.id === track.id);
          const resolvedIndex = index >= 0 ? index : 0;
          setQueueIndex(resolvedIndex);
          queueIndexRef.current = resolvedIndex;
        } else {
          const existingIdx = queueRef.current.findIndex((t) => t.id === track.id);
          if (existingIdx >= 0) {
            setQueueIndex(existingIdx);
            queueIndexRef.current = existingIdx;
          } else {
            const updated = [...queueRef.current, track];
            setQueue(updated);
            queueRef.current = updated;
            originalQueueRef.current = updated;
            const newIdx = updated.length - 1;
            setQueueIndex(newIdx);
            queueIndexRef.current = newIdx;
          }
        }

        // 2. Check if track is downloaded locally on device
        let audioUri = track.localAudioUri;
        if (!audioUri) {
          audioUri = (await DownloadService.getLocalAudioUri(track.id)) || undefined;
        }

        // Check synchronous in-memory stream cache (0ms instant!)
        if (!audioUri) {
          const cachedStream = ApiCache.getStreamSync(track.videoId || track.id);
          if (cachedStream?.url) {
            audioUri = cachedStream.url;
          }
        }

        // 3. If not in memory cache, resolve verified 320kbps native audio stream URL
        if (!audioUri) {
          const streamInfo = await StreamingService.getAudioStream(
            track.title,
            track.artist,
            track.videoId || track.id,
            track.durationSec
          );
          if (streamInfo?.url) {
            audioUri = streamInfo.url;
          }
        }

        // Check if a newer song was clicked while resolving this one
        if (sessionId !== playSessionRef.current) {
          return;
        }

        const resolvedTrack: Track = {
          ...track,
          localAudioUri: audioUri && audioUri.startsWith('file://') ? audioUri : undefined,
        };
        setCurrentTrack(resolvedTrack);

        StorageService.addToRecentlyPlayed(resolvedTrack);
        fetchLyrics(resolvedTrack);

        // Pre-populate background radio recommendations if queue has only 1 track
        if (queueRef.current.length <= 1) {
          DiscoveryService.getRadioTracks(
            resolvedTrack.videoId || resolvedTrack.id,
            resolvedTrack.title,
            resolvedTrack.artist
          ).then((recs) => {
            if (recs.length > 0 && queueRef.current.length <= 1) {
              const currentQ = queueRef.current;
              const filtered = recs.filter((r) => !currentQ.some((e) => e.id === r.id));
              const combined = [...currentQ, ...filtered];
              setQueue(combined);
              queueRef.current = combined;
              originalQueueRef.current = combined;
            }
          }).catch(() => { });
        }

        if (audioUri) {
          try {
            // 4. Native expo-audio playback (320kbps CDN or local downloaded file)
            activePlayerType.current = 'native';
            setActiveVideoId('');

            if (playerRef.current) {
              try {
                playerRef.current.pause();
                playerRef.current.clearLockScreenControls();
                playerRef.current.remove();
                playerRef.current = null;
              } catch { /* ignore */ }
            }

            const player = createAudioPlayer({ uri: audioUri }, { updateInterval: 500 });
            playerRef.current = player;

            player.addListener('playbackStatusUpdate', (status: any) => {
              if (sessionId !== playSessionRef.current) return;

              if (status.action === 'next' || status.userAction === 'next') {
                handleNextTrack();
                return;
              }
              if (status.action === 'prev' || status.userAction === 'prev') {
                playPrevious();
                return;
              }

              if (status.currentTime !== undefined && status.currentTime >= 0) {
                setPositionMillis(Math.floor(status.currentTime * 1000));
              }
              if (status.duration !== undefined && status.duration > 0) {
                setDurationMillis(Math.floor(status.duration * 1000));
              }

              if (status.playing) {
                setIsPlaying(true);
                setIsBuffering(false);
              } else if (status.isBuffering) {
                setIsBuffering(true);
              }

              if (status.didJustFinish) {
                if (repeatModeRef.current === 'one') {
                  player.seekTo(0);
                  player.play();
                } else {
                  handleNextTrack();
                }
              }
            });

            player.play();
            try {
              player.setActiveForLockScreen(
                true,
                {
                  title: resolvedTrack.title || 'Track',
                  artist: resolvedTrack.artist || 'Artist',
                  albumTitle: resolvedTrack.album || 'OpenTune',
                  artworkUrl: resolvedTrack.highResThumbnail || resolvedTrack.thumbnail,
                },
                {
                  showSeekBackward: true,
                  showSeekForward: true,
                }
              );
            } catch (lockScreenErr) {
              console.warn('Lock screen registration warning:', lockScreenErr);
            }
          } catch (nativeErr) {
            console.warn('Native player failed, falling back to YouTube engine:', nativeErr);
            activePlayerType.current = 'youtube';
            if (playerRef.current) {
              try {
                playerRef.current.pause();
                playerRef.current.clearLockScreenControls();
                playerRef.current.remove();
                playerRef.current = null;
              } catch { /* ignore */ }
            }
            const vid = resolvedTrack.videoId || resolvedTrack.id;
            setActiveVideoId(vid);
            setIsBuffering(true);
          }
        } else {
          // 5. Fallback to YouTube engine for YouTube-exclusive songs (like "Pal Pal")
          activePlayerType.current = 'youtube';
          if (playerRef.current) {
            try {
              playerRef.current.pause();
              playerRef.current.clearLockScreenControls();
              playerRef.current.remove();
              playerRef.current = null;
            } catch { /* ignore */ }
          }
          const vid = resolvedTrack.videoId || resolvedTrack.id;
          setActiveVideoId(vid);
          setIsBuffering(true);
        }
      } catch (err) {
        if (sessionId === playSessionRef.current) {
          console.warn('Error playing track:', err);
          setIsBuffering(false);
          setIsPlaying(false);
        }
      }
    },
    [fetchLyrics, handleNextTrack]
  );

  const onPlayerStateChange = useCallback(
    async (state: string) => {
      if (activePlayerType.current !== 'youtube') return;

      if (state === 'playing') {
        setIsPlaying(true);
        setIsBuffering(false);
      } else if (state === 'paused') {
        setIsPlaying(false);
        setIsBuffering(false);
      } else if (state === 'buffering' || state === 'unstarted') {
        setIsBuffering(true);
      } else if (state === 'ended') {
        setIsBuffering(false);
        if (repeatModeRef.current === 'one') {
          if (ytRef.current) {
            try { await ytRef.current.seekTo(0, true); } catch { /* ignore */ }
          }
        } else {
          await handleNextTrack();
        }
      }
    },
    [handleNextTrack]
  );

  const onPlayerReady = useCallback(() => {
    // Keep buffering true until media reaches 'playing' state to prevent visible spinner jump
  }, []);

  const pause = useCallback(async () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (playerRef.current) {
      playerRef.current.pause();
    }
  }, []);

  const resume = useCallback(async () => {
    if (!currentTrackRef.current) return;
    isPlayingRef.current = true;
    setIsPlaying(true);
    if (playerRef.current) {
      playerRef.current.play();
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
    if (playerRef.current) {
      await playerRef.current.seekTo(seconds);
    }
    if (activePlayerType.current === 'youtube' && ytRef.current) {
      try {
        await ytRef.current.seekTo(seconds, true);
      } catch { /* ignore */ }
    }
  }, []);

  const playNext = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await handleNextTrack();
  }, [handleNextTrack]);

  const playPrevious = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (positionMillisRef.current > 3000) {
      if (playerRef.current) {
        await playerRef.current.seekTo(0);
      }
      if (activePlayerType.current === 'youtube' && ytRef.current) {
        try { await ytRef.current.seekTo(0, true); } catch { /* ignore */ }
      }
      setPositionMillis(0);
      return;
    }
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (idx > 0 && q.length > 0) {
      await playTrack(q[idx - 1], q, idx - 1);
    } else {
      if (playerRef.current) {
        await playerRef.current.seekTo(0);
      }
      if (activePlayerType.current === 'youtube' && ytRef.current) {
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
        const shuffled = [currentTrack, ...remaining];
        setQueue(shuffled);
        queueRef.current = shuffled;
        setQueueIndex(0);
        queueIndexRef.current = 0;
      } else {
        setQueue(originalQueueRef.current);
        queueRef.current = originalQueueRef.current;
        const currIdx = originalQueueRef.current.findIndex((t) => t.id === currentTrack?.id);
        const resolvedIdx = currIdx >= 0 ? currIdx : 0;
        setQueueIndex(resolvedIdx);
        queueIndexRef.current = resolvedIdx;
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
    setQueue((prev) => {
      const next = [...prev, track];
      queueRef.current = next;
      originalQueueRef.current = next;
      return next;
    });
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      queueRef.current = updated;
      originalQueueRef.current = updated;
      return updated;
    });
  }, []);

  const clearQueue = useCallback(() => {
    if (currentTrack) {
      setQueue([currentTrack]);
      queueRef.current = [currentTrack];
      setQueueIndex(0);
      queueIndexRef.current = 0;
      originalQueueRef.current = [currentTrack];
    } else {
      setQueue([]);
      queueRef.current = [];
      setQueueIndex(-1);
      queueIndexRef.current = -1;
      originalQueueRef.current = [];
    }
  }, [currentTrack]);

  const stopTrack = useCallback(() => {
    playSessionRef.current++;
    activePlayerType.current = null;
    setActiveVideoId('');
    isPlayingRef.current = false;
    setIsPlaying(false);
    setCurrentTrack(null);
    setQueue([]);
    queueRef.current = [];
    setQueueIndex(-1);
    queueIndexRef.current = -1;
    setPositionMillis(0);
    setDurationMillis(1);
    setLyrics(null);
    originalQueueRef.current = [];
    if (playerRef.current) {
      try {
        playerRef.current.clearLockScreenControls();
        playerRef.current.pause();
        playerRef.current.remove();
        playerRef.current = null;
      } catch { /* ignore */ }
    }
  }, []);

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

      {/* Embedded YouTube Engine for tracks not on Saavn CDN (e.g. YouTube-exclusive songs like "Pal Pal") */}
      {activeVideoId ? (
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

export const useAudioPlayer = () => {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error('useAudioPlayer must be used within an AudioPlayerProvider');
  }
  return context;
};
