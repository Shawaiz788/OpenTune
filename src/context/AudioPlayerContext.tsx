/**
 * Global Audio Playback Context & Engine
 *
 * 100% Native expo-audio (ExoPlayer on Android / AVPlayer on iOS) with:
 * - Multi-tier direct stream resolution & fallback candidates
 * - Custom HTTP headers forwarded to ExoPlayer/AVPlayer
 * - Stall watchdog & 3-attempt position-preserving auto-recovery (Square-inspired)
 * - Background next-track prefetching & BandwidthWatch adaptive quality
 * - SponsorBlock `music_offtopic` intro/outro skipping
 * - Full background playback, lock screen controls, queue, lyrics, and offline downloads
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
import {
  AudioQualityPreference,
  BandwidthWatch,
  EffectiveQualityTier,
} from '../services/bandwidth-watch';
import { ApiCache } from '../services/cache';
import { DiscoveryService } from '../services/discovery';
import { DownloadService } from '../services/download';
import { LyricsService } from '../services/lyrics';
import { SkipSegment, SponsorBlockService } from '../services/sponsorblock';
import { ListeningRecap } from '../services/recap';
import { StorageService } from '../services/storage';
import { StreamCandidate, StreamInfo, StreamingService } from '../services/streaming';
import { getVisitorData } from '../services/innertube-clients';
import { LyricsData, RepeatMode, Track } from '../types/music';
import { usePreferences } from './PreferencesContext';

const STARTUP_STALL_TIMEOUT_MS = 9500;
const RETRY_WINDOW_MS = 60_000;
const MAX_RETRIES_IN_WINDOW = 3;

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
  streamInfo: StreamInfo | null;
  streamBadge: string;
  audioQuality: AudioQualityPreference;
  effectiveQuality: EffectiveQualityTier;
  playbackError: string | null;
  sleepTimerMinutes: number;
  sleepTimerEndsAt: number | null;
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
  setAudioQuality: (pref: AudioQualityPreference) => Promise<void>;
  retryCurrentTrack: () => Promise<void>;
  setSleepTimer: (minutes: number) => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | null>(null);

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { prefs } = usePreferences();
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const playerRef = useRef<AudioPlayer | null>(null);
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
  const [streamInfo, setStreamInfo] = useState<StreamInfo | null>(null);
  const [streamBadge, setStreamBadge] = useState<string>('STREAM');
  const [audioQuality, setAudioQualityState] = useState<AudioQualityPreference>('auto');
  const [effectiveQuality, setEffectiveQuality] = useState<EffectiveQualityTier>('high');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number>(0);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Watchdog, recovery & SponsorBlock refs
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryStateRef = useRef<{ trackId: string; count: number; windowStartMs: number }>({
    trackId: '',
    count: 0,
    windowStartMs: 0,
  });
  const sponsorSegmentsRef = useRef<SkipSegment[]>([]);
  const skippedSegmentsRef = useRef<Set<number>>(new Set());

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const destroyNativePlayer = useCallback(() => {
    clearStallTimer();
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.clearLockScreenControls();
        playerRef.current.remove();
      } catch {
        // ignore
      }
      playerRef.current = null;
    }
  }, [clearStallTimer]);

  // Initialize native audio session, BandwidthWatch, and warm InnerTube visitorData
  useEffect(() => {
    getVisitorData().catch(() => {});

    BandwidthWatch.init().then(() => {
      setAudioQualityState(BandwidthWatch.getPreference());
      setEffectiveQuality(BandwidthWatch.getEffectiveTier());
    });

    const unsubBandwidth = BandwidthWatch.subscribe((pref, eff) => {
      setAudioQualityState(pref);
      setEffectiveQuality(eff);
    });

    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      shouldRouteThroughEarpiece: false,
    }).catch((err) => {
      console.warn('Failed to set audio mode:', err);
    });

    return () => {
      unsubBandwidth();
      destroyNativePlayer();
    };
  }, [destroyNativePlayer]);

  // Poll playback progress when running in YouTube last-resort fallback mode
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
        } catch {
          // ignore
        }
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, activeVideoId]);

  const prefetchUpcoming = useCallback((q: Track[], idx: number) => {
    if (!prefsRef.current.prefetchNextTrack) return;
    if (idx >= 0 && idx + 1 < q.length) {
      StreamingService.prefetchStream(q[idx + 1]);
    }
  }, []);

  // Apply live playback speed whenever user updates it in Settings
  useEffect(() => {
    if (playerRef.current && typeof (playerRef.current as any).setPlaybackRate === 'function') {
      try {
        (playerRef.current as any).setPlaybackRate(prefs.playbackSpeed);
      } catch {
        // ignore unsupported platform
      }
    }
  }, [prefs.playbackSpeed]);

  const setSleepTimer = useCallback((minutes: number) => {
    if (sleepTimerRef.current) {
      clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    setSleepTimerMinutes(minutes);
    if (minutes <= 0) {
      setSleepTimerEndsAt(null);
      return;
    }
    const endsAt = Date.now() + minutes * 60_000;
    setSleepTimerEndsAt(endsAt);
    sleepTimerRef.current = setTimeout(() => {
      isPlayingRef.current = false;
      setIsPlaying(false);
      if (playerRef.current) {
        try {
          playerRef.current.pause();
        } catch {
          // ignore
        }
      }
      setSleepTimerMinutes(0);
      setSleepTimerEndsAt(null);
      sleepTimerRef.current = null;
    }, minutes * 60_000);
  }, []);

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

  // Forward declarations via refs so listeners always call the latest callbacks
  const handleNextTrackRef = useRef<() => Promise<void>>(async () => {});
  const playPreviousRef = useRef<() => Promise<void>>(async () => {});

  const mountNativeStream = useCallback(
    (
      sessionId: number,
      resolvedTrack: Track,
      candidates: StreamCandidate[],
      candidateIndex: number,
      resumePositionSec = 0,
      isOfflineFile = false
    ) => {
      if (sessionId !== playSessionRef.current) return;

      const activeCandidate = candidates[candidateIndex];
      if (!activeCandidate?.url) {
        // Every native candidate failed — fall back to YouTube iframe engine as last resort
        activePlayerType.current = 'youtube';
        destroyNativePlayer();
        const vid = resolvedTrack.videoId || resolvedTrack.id;
        setStreamBadge('YT');
        setActiveVideoId(vid);
        setIsBuffering(true);
        return;
      }

      destroyNativePlayer();
      activePlayerType.current = 'native';
      setActiveVideoId('');
      setPlaybackError(null);

      const loadStartedAt = Date.now();
      let hasStartedPlaying = false;
      let hasTriggeredFailover = false;

      const currentStreamMeta: StreamInfo = {
        url: activeCandidate.url,
        bitrate: activeCandidate.bitrate,
        quality: activeCandidate.quality,
        codec: activeCandidate.codec,
        mimeType: activeCandidate.mimeType,
        source: activeCandidate.source,
        headers: activeCandidate.headers,
        fallbacks: candidates.slice(candidateIndex + 1),
      };
      setStreamInfo(currentStreamMeta);
      setStreamBadge(StreamingService.formatQualityBadge(currentStreamMeta, isOfflineFile));

      const triggerFailover = async (reason: string) => {
        if (hasTriggeredFailover || sessionId !== playSessionRef.current) return;
        hasTriggeredFailover = true;
        clearStallTimer();
        BandwidthWatch.recordStall();

        const savedPosSec = Math.max(resumePositionSec, Math.floor(positionMillisRef.current / 1000));

        // 1. Try next pre-resolved candidate immediately
        if (candidateIndex + 1 < candidates.length) {
          mountNativeStream(
            sessionId,
            resolvedTrack,
            candidates,
            candidateIndex + 1,
            savedPosSec,
            false
          );
          return;
        }

        // 2. Square-inspired 3-attempt position-preserving auto-recovery within 60s window
        const now = Date.now();
        const vid = resolvedTrack.videoId || resolvedTrack.id;
        if (
          retryStateRef.current.trackId !== vid ||
          now - retryStateRef.current.windowStartMs > RETRY_WINDOW_MS
        ) {
          retryStateRef.current = { trackId: vid, count: 0, windowStartMs: now };
        }

        if (retryStateRef.current.count < MAX_RETRIES_IN_WINDOW && !isOfflineFile) {
          retryStateRef.current.count += 1;
          const attempt = retryStateRef.current.count;
          setIsBuffering(true);

          // Invalidate broken URL and exclude the client that just failed on first retry
          const failedClientId = activeCandidate.source.startsWith('innertube_')
            ? activeCandidate.source.replace('innertube_', '').toUpperCase()
            : undefined;
          await StreamingService.forgetStream(vid, resolvedTrack.title, resolvedTrack.artist);
          await new Promise((r) => setTimeout(r, attempt === 1 ? 350 : 900 * attempt));
          if (sessionId !== playSessionRef.current) return;

          const fresh = await StreamingService.getAudioStream(
            resolvedTrack.title,
            resolvedTrack.artist,
            vid,
            resolvedTrack.durationSec,
            {
              bypassCache: true,
              includeBackupMirrors: true,
              excludeClientIds: attempt === 1 && failedClientId ? [failedClientId] : undefined,
            }
          );
          if (sessionId !== playSessionRef.current) return;

          if (fresh?.url) {
            const freshCandidates: StreamCandidate[] = [
              {
                url: fresh.url,
                source: fresh.source,
                bitrate: fresh.bitrate,
                codec: fresh.codec,
                mimeType: fresh.mimeType,
                contentLength: fresh.contentLength,
                headers: fresh.headers,
                quality: fresh.quality,
              },
              ...(fresh.fallbacks || []),
            ];
            mountNativeStream(sessionId, resolvedTrack, freshCandidates, 0, savedPosSec, false);
            return;
          }
        }

        // 3. Absolute last resort: embedded YouTube engine so playback never gives up
        console.warn(`Native stream failover (${reason}) — activating fallback engine`);
        activePlayerType.current = 'youtube';
        destroyNativePlayer();
        setStreamBadge('YT');
        setActiveVideoId(vid);
        setIsBuffering(true);
      };

      try {
        const audioSource = activeCandidate.headers
          ? { uri: activeCandidate.url, headers: activeCandidate.headers }
          : { uri: activeCandidate.url };

        const player = createAudioPlayer(audioSource, { updateInterval: 350 });
        playerRef.current = player;

        // Startup stall watchdog: if ExoPlayer/AVPlayer never begins playing within 9.5s, failover!
        stallTimerRef.current = setTimeout(() => {
          if (!hasStartedPlaying && sessionId === playSessionRef.current) {
            triggerFailover('startup_timeout');
          }
        }, STARTUP_STALL_TIMEOUT_MS);

        player.addListener('playbackStatusUpdate', (status: any) => {
          if (sessionId !== playSessionRef.current) return;

          if (status.action === 'next' || status.userAction === 'next') {
            handleNextTrackRef.current();
            return;
          }
          if (status.action === 'prev' || status.userAction === 'prev') {
            playPreviousRef.current();
            return;
          }

          if (status.error) {
            triggerFailover(String(status.error));
            return;
          }

          if (status.currentTime !== undefined && status.currentTime >= 0) {
            const posMs = Math.floor(status.currentTime * 1000);
            setPositionMillis(posMs);

            // SponsorBlock `music_offtopic` auto-skip (respects user toggle in Settings)
            const segments = sponsorSegmentsRef.current;
            if (prefsRef.current.sponsorBlockEnabled && segments.length > 0 && status.playing) {
              for (let i = 0; i < segments.length; i++) {
                const seg = segments[i];
                if (
                  !skippedSegmentsRef.current.has(i) &&
                  status.currentTime >= seg.startSec &&
                  status.currentTime < seg.endSec - 0.5
                ) {
                  skippedSegmentsRef.current.add(i);
                  player.seekTo(seg.endSec);
                  break;
                }
              }
            }
          }

          if (status.duration !== undefined && status.duration > 0) {
            setDurationMillis(Math.floor(status.duration * 1000));
          }

          if (status.playing) {
            if (!hasStartedPlaying) {
              hasStartedPlaying = true;
              clearStallTimer();
              BandwidthWatch.recordTrackStart(Date.now() - loadStartedAt, false);
              if (resumePositionSec > 1) {
                try {
                  player.seekTo(resumePositionSec);
                } catch {
                  // ignore
                }
              }
            }
            setIsPlaying(true);
            setIsBuffering(false);
          } else if (status.isBuffering) {
            setIsBuffering(true);
          }

          if (status.didJustFinish) {
            if (repeatModeRef.current === 'one') {
              skippedSegmentsRef.current.clear();
              player.seekTo(0);
              player.play();
        if (
          prefsRef.current.playbackSpeed !== 1 &&
          typeof (player as any).setPlaybackRate === 'function'
        ) {
          try {
            (player as any).setPlaybackRate(prefsRef.current.playbackSpeed);
          } catch {
            // ignore
          }
        }
            } else {
              handleNextTrackRef.current();
            }
          }
        });

        player.play();
        if (
          prefsRef.current.playbackSpeed !== 1 &&
          typeof (player as any).setPlaybackRate === 'function'
        ) {
          try {
            (player as any).setPlaybackRate(prefsRef.current.playbackSpeed);
          } catch {
            // ignore
          }
        }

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
      } catch (nativeErr: any) {
        triggerFailover(nativeErr?.message || 'create_player_error');
      }
    },
    [clearStallTimer, destroyNativePlayer]
  );

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], startIndex?: number) => {
      // Flush previous track's audible listening time into monthly Listening Recap
      const prevTrack = currentTrackRef.current;
      const prevPosMs = positionMillisRef.current;
      if (prevTrack && prevPosMs >= 15_000) {
        ListeningRecap.recordPlay(prevTrack, prevPosMs).catch(() => {});
      }

      const sessionId = ++playSessionRef.current;
      destroyNativePlayer();
      sponsorSegmentsRef.current = [];
      skippedSegmentsRef.current.clear();

      try {
        // Instant 0ms UI feedback
        setCurrentTrack(track);
        setIsBuffering(true);
        setPlaybackError(null);
        setPositionMillis(0);
        isPlayingRef.current = true;
        setIsPlaying(true);

        if (track.durationSec && track.durationSec > 0) {
          setDurationMillis(track.durationSec * 1000);
        }

        // Queue synchronization (stores symbolic track objects only)
        let activeQueue = queueRef.current;
        let activeIdx = queueIndexRef.current;

        if (newQueue && newQueue.length > 0) {
          originalQueueRef.current = newQueue;
          setQueue(newQueue);
          queueRef.current = newQueue;
          activeQueue = newQueue;
          const index =
            startIndex !== undefined
              ? startIndex
              : newQueue.findIndex((t) => t.id === track.id);
          activeIdx = index >= 0 ? index : 0;
          setQueueIndex(activeIdx);
          queueIndexRef.current = activeIdx;
        } else {
          const existingIdx = queueRef.current.findIndex((t) => t.id === track.id);
          if (existingIdx >= 0) {
            activeIdx = existingIdx;
            setQueueIndex(existingIdx);
            queueIndexRef.current = existingIdx;
          } else {
            const updated = [...queueRef.current, track];
            setQueue(updated);
            queueRef.current = updated;
            originalQueueRef.current = updated;
            activeQueue = updated;
            activeIdx = updated.length - 1;
            setQueueIndex(activeIdx);
            queueIndexRef.current = activeIdx;
          }
        }

        // Prefetch next track in background (Square next-track prefetch strategy)
        prefetchUpcoming(activeQueue, activeIdx);

        // Fetch SponsorBlock non-music segments asynchronously
        const vid = track.videoId || track.id;
        if (vid) {
          SponsorBlockService.getSkipSegments(vid)
            .then((segs) => {
              if (sessionId === playSessionRef.current) {
                sponsorSegmentsRef.current = segs;
              }
            })
            .catch(() => {});
        }

        // 1. Check offline downloaded file first
        let localUri = track.localAudioUri;
        if (!localUri) {
          localUri = (await DownloadService.getLocalAudioUri(track.id)) || undefined;
        }

        if (sessionId !== playSessionRef.current) return;

        const resolvedTrack: Track = {
          ...track,
          localAudioUri: localUri && localUri.startsWith('file://') ? localUri : undefined,
        };
        setCurrentTrack(resolvedTrack);
        StorageService.addToRecentlyPlayed(resolvedTrack);
        fetchLyrics(resolvedTrack);

        // Auto-populate radio recommendations if queue has only 1 track
        if (queueRef.current.length <= 1) {
          DiscoveryService.getRadioTracks(vid, resolvedTrack.title, resolvedTrack.artist)
            .then((recs) => {
              if (recs.length > 0 && queueRef.current.length <= 1) {
                const currentQ = queueRef.current;
                const filtered = recs.filter((r) => !currentQ.some((e) => e.id === r.id));
                const combined = [...currentQ, ...filtered];
                setQueue(combined);
                queueRef.current = combined;
                originalQueueRef.current = combined;
                prefetchUpcoming(combined, queueIndexRef.current);
              }
            })
            .catch(() => {});
        }

        if (resolvedTrack.localAudioUri) {
          mountNativeStream(
            sessionId,
            resolvedTrack,
            [
              {
                url: resolvedTrack.localAudioUri,
                source: 'offline_storage',
                codec: 'OFFLINE',
                quality: 'high',
              },
            ],
            0,
            0,
            true
          );
          return;
        }

        // 2. Check synchronous 0ms memory cache, then resolve multi-tier verified streams
        const tier = BandwidthWatch.getEffectiveTier();
        let resolvedInfo: StreamInfo | null = ApiCache.getStreamSync(`${vid}_${tier}`);
        if (!resolvedInfo?.url) {
          resolvedInfo = await StreamingService.getAudioStream(
            resolvedTrack.title,
            resolvedTrack.artist,
            vid,
            resolvedTrack.durationSec
          );
        }

        if (sessionId !== playSessionRef.current) return;

        if (resolvedInfo?.url) {
          const candidates: StreamCandidate[] = [
            {
              url: resolvedInfo.url,
              source: resolvedInfo.source,
              bitrate: resolvedInfo.bitrate,
              codec: resolvedInfo.codec,
              mimeType: resolvedInfo.mimeType,
              contentLength: resolvedInfo.contentLength,
              headers: resolvedInfo.headers,
              quality: resolvedInfo.quality,
            },
            ...(resolvedInfo.fallbacks || []),
          ];
          mountNativeStream(sessionId, resolvedTrack, candidates, 0, 0, false);
        } else {
          // Last-resort fallback to YouTube player engine
          activePlayerType.current = 'youtube';
          setStreamBadge('YT');
          setActiveVideoId(vid);
          setIsBuffering(true);
        }
      } catch (err: any) {
        if (sessionId === playSessionRef.current) {
          console.warn('Error playing track:', err);
          setPlaybackError(err?.message || 'Unable to play track');
          setIsBuffering(false);
          setIsPlaying(false);
        }
      }
    },
    [destroyNativePlayer, fetchLyrics, mountNativeStream, prefetchUpcoming]
  );

  const handleNextTrack = useCallback(async () => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;

    if (idx >= 0 && idx + 1 < q.length) {
      await playTrack(q[idx + 1], q, idx + 1);
    } else if (repeatModeRef.current === 'all' && q.length > 0) {
      await playTrack(q[0], q, 0);
    } else if (prefsRef.current.autoplayRadio) {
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
    } else {
      isPlayingRef.current = false;
      setIsPlaying(false);
    }
  }, [playTrack]);

  handleNextTrackRef.current = handleNextTrack;

  const playPrevious = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (positionMillisRef.current > 3000) {
      if (playerRef.current) {
        await playerRef.current.seekTo(0);
      }
      if (activePlayerType.current === 'youtube' && ytRef.current) {
        try {
          await ytRef.current.seekTo(0, true);
        } catch {
          // ignore
        }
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
        try {
          await ytRef.current.seekTo(0, true);
        } catch {
          // ignore
        }
      }
      setPositionMillis(0);
    }
  }, [playTrack]);

  playPreviousRef.current = playPrevious;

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
            try {
              await ytRef.current.seekTo(0, true);
            } catch {
              // ignore
            }
          }
        } else {
          await handleNextTrack();
        }
      }
    },
    [handleNextTrack]
  );

  const onPlayerReady = useCallback(() => {}, []);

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
    const seconds = Math.max(0, posMillis / 1000);
    setPositionMillis(posMillis);
    if (playerRef.current) {
      await playerRef.current.seekTo(seconds);
    }
    if (activePlayerType.current === 'youtube' && ytRef.current) {
      try {
        await ytRef.current.seekTo(seconds, true);
      } catch {
        // ignore
      }
    }
  }, []);

  const playNext = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await handleNextTrack();
  }, [handleNextTrack]);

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
        prefetchUpcoming(shuffled, 0);
      } else {
        setQueue(originalQueueRef.current);
        queueRef.current = originalQueueRef.current;
        const currIdx = originalQueueRef.current.findIndex((t) => t.id === currentTrack?.id);
        const resolvedIdx = currIdx >= 0 ? currIdx : 0;
        setQueueIndex(resolvedIdx);
        queueIndexRef.current = resolvedIdx;
        prefetchUpcoming(originalQueueRef.current, resolvedIdx);
      }
      return next;
    });
  }, [currentTrack, prefetchUpcoming]);

  const cycleRepeat = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const addToQueue = useCallback(
    (track: Track) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setQueue((prev) => {
        const next = [...prev, track];
        queueRef.current = next;
        originalQueueRef.current = next;
        prefetchUpcoming(next, queueIndexRef.current);
        return next;
      });
    },
    [prefetchUpcoming]
  );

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
    setStreamInfo(null);
    setStreamBadge('STREAM');
    setPlaybackError(null);
    setQueue([]);
    queueRef.current = [];
    setQueueIndex(-1);
    queueIndexRef.current = -1;
    setPositionMillis(0);
    setDurationMillis(1);
    setLyrics(null);
    originalQueueRef.current = [];
    destroyNativePlayer();
  }, [destroyNativePlayer]);

  const setAudioQuality = useCallback(
    async (pref: AudioQualityPreference) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await BandwidthWatch.setPreference(pref);
      // If a track is currently streaming online, seamlessly reload at new quality keeping position
      const track = currentTrackRef.current;
      if (track && !track.localAudioUri) {
        const savedPos = Math.floor(positionMillisRef.current / 1000);
        const vid = track.videoId || track.id;
        const fresh = await StreamingService.getAudioStream(
          track.title,
          track.artist,
          vid,
          track.durationSec,
          { bypassCache: true }
        );
        if (fresh?.url && currentTrackRef.current?.id === track.id) {
          const sessionId = ++playSessionRef.current;
          mountNativeStream(
            sessionId,
            track,
            [
              {
                url: fresh.url,
                source: fresh.source,
                bitrate: fresh.bitrate,
                codec: fresh.codec,
                mimeType: fresh.mimeType,
                headers: fresh.headers,
                quality: fresh.quality,
              },
              ...(fresh.fallbacks || []),
            ],
            0,
            savedPos,
            false
          );
        }
      }
    },
    [mountNativeStream]
  );

  const retryCurrentTrack = useCallback(async () => {
    const track = currentTrackRef.current;
    if (!track) return;
    await StreamingService.forgetStream(track.videoId || track.id, track.title, track.artist);
    await playTrack(track, queueRef.current, queueIndexRef.current);
  }, [playTrack]);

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
        streamInfo,
        streamBadge,
        audioQuality,
        effectiveQuality,
        playbackError,
        sleepTimerMinutes,
        sleepTimerEndsAt,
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
        setAudioQuality,
        retryCurrentTrack,
        setSleepTimer,
      }}
    >
      {children}

      {/* Last-resort Embedded YouTube Engine if all native stream tiers fail */}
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
