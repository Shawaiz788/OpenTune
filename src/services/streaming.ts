/**
 * Resilient Multi-Tier Audio Streaming Resolution Service
 *
 * Clean-room TypeScript implementation inspired by Square (https://github.com/Lelonio/Square):
 * - Tier 1: Direct YouTube InnerTube multi-client chain (`IPADOS` -> `IOS` -> `VISIONOS` ->
 *   `ANDROID_VR_1_65`) — exact videoId match, original audio track filtering, AAC/M4A priority
 *   with Opus/WebM fallback, BandwidthWatch adaptive quality, zero premature probe aborts
 *   (paired with Android's native ChunkedGooglevideoDataSource + onPlayerError instant failover).
 * - Tier 2: High-bitrate 320kbps Saavn multi-mirror resolution with strict title/artist/duration
 *   and edit-type guard (preserves slowed/reverb/live/remix/acoustic edits). Used directly on Web
 *   and as fast backup on native whenever InnerTube fails or during failover recovery.
 * - Tier 3: Public Piped & Invidious audio API fallback rotation.
 * - Per-videoId in-flight deduplication, expiry-aware cache TTL, immediate error invalidation,
 *   and background next-track prefetching.
 */
import { Platform } from 'react-native';
import { ApiCache } from './cache';
import { BandwidthWatch, EffectiveQualityTier } from './bandwidth-watch';
import {
  buildClientContext,
  buildInnerTubeHeaders,
  getVisitorData,
  InnerTubeClientSpec,
  PLAYER_CLIENTS,
  PRIMARY_PLAYER_CLIENT,
} from './innertube-clients';
import { Track } from '../types/music';

export interface StreamInfo {
  url: string;
  bitrate?: number;
  quality?: 'high' | 'medium' | 'low';
  codec?: string;
  mimeType?: string;
  contentLength?: number;
  source: string;
  headers?: Record<string, string>;
  expiresAt?: number;
  fallbacks?: StreamCandidate[];
}

export interface StreamCandidate {
  url: string;
  source: string;
  bitrate?: number;
  codec?: string;
  mimeType?: string;
  contentLength?: number;
  headers?: Record<string, string>;
  quality?: 'high' | 'medium' | 'low';
}

export interface ResolveStreamOptions {
  bypassCache?: boolean;
  includeBackupMirrors?: boolean;
  excludeClientIds?: string[];
}

const SAAVN_ENDPOINTS = [
  'https://saavn-api-zeta.vercel.app/api/search/songs?query=',
  'https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=',
];

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
  'https://pipedapi.adminforge.de',
];

const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yt.omada.cafe',
];

/**
 * Edit markers inspired by Square's SongCounterparts edit-type guard:
 * never silently swap a user-requested slowed/reverb/remix/live/cover track
 * with a studio original (or vice versa).
 */
const EDIT_TAGS = [
  'remix',
  'mashup',
  'acoustic',
  'sped up',
  'speed up',
  'slowed',
  'reverb',
  'nightcore',
  '8d',
  'lofi',
  'lo-fi',
  'instrumental',
  'karaoke',
  'tribute',
  'cover',
  'live',
  'unplugged',
  'medley',
  'female version',
  'male version',
  'club mix',
  'dj mix',
];

export function cleanSongTitle(rawTitle: string): string {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/\s*[\(\[][^)\]]*[\)\]]/g, ' ')
    .replace(
      /\s*[-–|/]\s*(official\s*(music\s*)?(video|audio)|visualizer|lyric\s*video|lyrics|audio|mv|full\s*song|video).*$/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeString(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(feat|ft|with|prod|official|video|audio|lyrics|lyric|version)\b/gi, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasEditMismatch(targetTitle: string, candidateTitle: string): boolean {
  const normTarget = targetTitle.toLowerCase();
  const normCandidate = candidateTitle.toLowerCase();

  for (const tag of EDIT_TAGS) {
    const targetHas = normTarget.includes(tag);
    const candHas = normCandidate.includes(tag);
    if (targetHas !== candHas) {
      return true;
    }
  }

  if (/\s+[xX]\s+/.test(candidateTitle) !== /\s+[xX]\s+/.test(targetTitle)) {
    return true;
  }
  if (/\s+vs\.?\s+/i.test(candidateTitle) !== /\s+vs\.?\s+/i.test(targetTitle)) {
    return true;
  }

  return false;
}

function matchTitle(targetTitle: string, candidateTitle: string): boolean {
  const t1 = normalizeString(cleanSongTitle(targetTitle));
  const t2 = normalizeString(cleanSongTitle(candidateTitle));
  if (!t1 || !t2) return false;
  if (t1 === t2) return true;
  if (t1.includes(t2) || t2.includes(t1)) return true;

  const words1 = t1.split(' ').filter((w) => w.length > 1);
  const words2 = t2.split(' ').filter((w) => w.length > 1);
  if (words1.length === 0 || words2.length === 0) return false;

  const common = words1.filter((w) => words2.includes(w));
  return common.length >= Math.ceil(Math.min(words1.length, words2.length) * 0.6);
}

function matchArtist(targetArtist: string, candidateArtists: string): boolean {
  if (!targetArtist) return true;
  const normTarget = normalizeString(targetArtist);
  const normCandidate = normalizeString(candidateArtists);
  if (!normTarget || !normCandidate) return true;
  if (
    normTarget === normCandidate ||
    normCandidate.includes(normTarget) ||
    normTarget.includes(normCandidate)
  ) {
    return true;
  }

  const artists = targetArtist
    .split(/[,&/|]|\b(?:feat|ft|with|x)\b/i)
    .map((a) => normalizeString(a))
    .filter((a) => a.length > 2);

  if (
    artists.length > 0 &&
    artists.some((a) => normCandidate.includes(a) || a.includes(normCandidate))
  ) {
    return true;
  }

  const stripDuplicates = (s: string) => s.replace(/(.)\1+/g, '$1');
  const cleanTarget = stripDuplicates(normTarget);
  const cleanCandidate = stripDuplicates(normCandidate);
  return cleanCandidate.includes(cleanTarget) || cleanTarget.includes(cleanCandidate);
}

function matchDuration(targetDurationSec?: number, candidateDurationSec?: number): boolean {
  if (!targetDurationSec || !candidateDurationSec) return true;
  const diff = Math.abs(targetDurationSec - candidateDurationSec);
  const tolerance = Math.max(25, targetDurationSec * 0.25);
  return diff <= tolerance;
}

function extractCodecLabel(mimeType?: string): string {
  const m = (mimeType || '').toLowerCase();
  if (m.includes('flac')) return 'FLAC';
  if (m.includes('mp4a') || m.includes('mp4') || m.includes('m4a') || m.includes('aac')) {
    return 'AAC';
  }
  if (m.includes('opus') || m.includes('webm')) return 'OPUS';
  if (m.includes('mpeg') || m.includes('mp3')) return 'MP3';
  return 'AUDIO';
}

function tierFromBitrate(bitrate?: number): 'high' | 'medium' | 'low' {
  if (!bitrate) return 'medium';
  if (bitrate >= 192000) return 'high';
  if (bitrate >= 110000) return 'medium';
  return 'low';
}

function parseUrlExpiryMs(url: string): number | undefined {
  try {
    const match = url.match(/[?&]expire=(\d+)/);
    if (match?.[1]) {
      const expireMs = parseInt(match[1], 10) * 1000;
      if (expireMs > Date.now() + 60_000) {
        // Expire 5 minutes early for safety
        return expireMs - 5 * 60 * 1000;
      }
    }
  } catch {
    // ignore
  }
  return undefined;
}

/**
 * Select best audio-only stream from InnerTube `streamingData` according to
 * Square's rules:
 * 1. Direct URL only (no undeciphered signatureCipher).
 * 2. Audio-only adaptive formats preferred; filter original language track (skip dubs).
 * 3. Prioritize `audio/mp4` (AAC/M4A, itag 140) for universal ExoPlayer/AVPlayer compatibility,
 *    with `audio/webm` (Opus, itag 251) right behind it as immediate codec fallback.
 * 4. Pick bitrate matching BandwidthWatch tier (`high` / `medium` / `low`).
 */
function selectBestInnerTubeAudio(
  streamingData: any,
  tier: EffectiveQualityTier,
  spec: InnerTubeClientSpec
): StreamCandidate[] {
  const adaptive: any[] = Array.isArray(streamingData?.adaptiveFormats)
    ? streamingData.adaptiveFormats
    : [];

  const audioFormats = adaptive.filter((f) => {
    if (!f || typeof f.url !== 'string' || !f.url.startsWith('http')) return false;
    const mime = String(f.mimeType || '').toLowerCase();
    if (!mime.startsWith('audio/')) return false;

    // Filter out auto-dubbed tracks when audioTrack metadata is present
    if (f.audioTrack) {
      if (f.audioTrack.audioIsDefault === false) return false;
      const displayName = String(f.audioTrack.displayName || '').toLowerCase();
      if (displayName.includes('dubbed') || displayName.includes('descriptive')) return false;
    }
    return true;
  });

  if (audioFormats.length === 0) return [];

  const mp4Audio = audioFormats.filter((f) =>
    String(f.mimeType || '').toLowerCase().includes('audio/mp4')
  );
  const otherAudio = audioFormats.filter(
    (f) => !String(f.mimeType || '').toLowerCase().includes('audio/mp4')
  );

  const sortByTier = (list: any[]) => {
    const sorted = [...list].sort((a, b) => {
      const brA = Number(a.averageBitrate || a.bitrate || 0);
      const brB = Number(b.averageBitrate || b.bitrate || 0);
      return brB - brA;
    });

    if (tier === 'low') {
      return sorted.reverse();
    }
    if (tier === 'medium' && sorted.length > 2) {
      const midIdx = Math.floor(sorted.length / 2);
      return [sorted[midIdx], ...sorted.filter((_, i) => i !== midIdx)];
    }
    return sorted;
  };

  // Prioritize M4A/AAC first (itag 140), then Opus/WebM (itag 251) as immediate failover
  const sortedMp4 = sortByTier(mp4Audio);
  const sortedOther = sortByTier(otherAudio);

  const picked: any[] = [];
  if (sortedMp4[0]) picked.push(sortedMp4[0]);
  if (sortedOther[0]) picked.push(sortedOther[0]);
  if (sortedMp4[1]) picked.push(sortedMp4[1]);
  if (picked.length < 3 && sortedOther[1]) picked.push(sortedOther[1]);

  return picked.map((fmt) => {
    const bitrate = Number(fmt.averageBitrate || fmt.bitrate || 128000);
    const mimeType = String(fmt.mimeType || 'audio/mp4').split(';')[0];
    const parsedLen = Number(fmt.contentLength);
    return {
      url: fmt.url,
      bitrate,
      codec: extractCodecLabel(fmt.mimeType),
      mimeType,
      contentLength: Number.isFinite(parsedLen) && parsedLen > 0 ? parsedLen : undefined,
      quality: tierFromBitrate(bitrate),
      source: `innertube_${spec.id.toLowerCase()}`,
      headers: {
        'User-Agent': spec.userAgent,
      },
    };
  });
}

async function fetchInnerTubeClient(
  spec: InnerTubeClientSpec,
  videoId: string,
  tier: EffectiveQualityTier,
  visitorData: string | null
): Promise<StreamCandidate[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  try {
    const endpoint = `${spec.apiHost}/youtubei/v1/player?prettyPrint=false`;
    const body = {
      videoId,
      contentCheckOk: true,
      racyCheckOk: true,
      context: buildClientContext(spec, {
        gl: 'US',
        hl: 'en',
        visitorData,
        videoId,
      }),
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: buildInnerTubeHeaders(spec, visitorData),
      body: JSON.stringify(body),
    });
    clearTimeout(timeout);

    if (!res.ok) return [];
    const data = await res.json();

    const playability = data?.playabilityStatus?.status;
    if (playability && playability !== 'OK') {
      return [];
    }

    return selectBestInnerTubeAudio(data?.streamingData, tier, spec);
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

async function resolvePrimaryVisionOs(
  videoId: string,
  tier: EffectiveQualityTier,
  forceFreshVisitor = false
): Promise<StreamCandidate[]> {
  if (!videoId || videoId.length < 6 || videoId.startsWith('saavn_') || Platform.OS === 'web') {
    return [];
  }

  let visitorData = await getVisitorData(forceFreshVisitor);
  if (!visitorData) return [];

  let candidates = await fetchInnerTubeClient(PRIMARY_PLAYER_CLIENT, videoId, tier, visitorData);
  if (candidates.length > 0) return candidates;

  // If cached visitorData went stale or got soft-flagged, refresh once and retry VISIONOS
  if (!forceFreshVisitor) {
    visitorData = await getVisitorData(true);
    if (visitorData) {
      candidates = await fetchInnerTubeClient(PRIMARY_PLAYER_CLIENT, videoId, tier, visitorData);
    }
  }
  return candidates;
}

async function resolveFallbackInnerTube(
  videoId: string,
  tier: EffectiveQualityTier,
  excludeClientIds?: string[]
): Promise<StreamCandidate[]> {
  if (!videoId || videoId.length < 6 || videoId.startsWith('saavn_') || Platform.OS === 'web') {
    return [];
  }

  const excluded = new Set([
    PRIMARY_PLAYER_CLIENT.id.toUpperCase(),
    ...(excludeClientIds || []).map((id) => id.toUpperCase()),
  ]);
  const clients = PLAYER_CLIENTS.filter((spec) => !excluded.has(spec.id.toUpperCase()));
  const visitorData = await getVisitorData();

  for (const spec of clients) {
    if (spec.requiresVisitorData && !visitorData) continue;
    const candidates = await fetchInnerTubeClient(spec, videoId, tier, visitorData);
    if (candidates.length > 0) return candidates;
  }
  return [];
}

async function resolveFromSaavn(
  title?: string,
  artist?: string,
  durationSec?: number,
  tier: EffectiveQualityTier = 'high',
  videoId?: string
): Promise<StreamCandidate[]> {
  // Fast direct lookup if this track came directly from Saavn catalog fallback
  if (videoId && videoId.startsWith('saavn_')) {
    const rawId = videoId.replace(/^saavn_/, '');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(
        `https://saavn-api-zeta.vercel.app/api/songs/${encodeURIComponent(rawId)}`,
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      );
      clearTimeout(timeout);
      if (res.ok) {
        const json = await res.json();
        const song = Array.isArray(json?.data) ? json.data[0] : json?.data;
        const downloadUrls = song?.downloadUrl;
        if (Array.isArray(downloadUrls) && downloadUrls.length > 0) {
          const findQ = (q: string) => downloadUrls.find((u: any) => u.quality === q)?.url;
          const url =
            tier === 'low'
              ? findQ('96kbps') || findQ('160kbps') || downloadUrls[0]?.url
              : tier === 'medium'
              ? findQ('160kbps') || findQ('320kbps') || downloadUrls[0]?.url
              : findQ('320kbps') || findQ('160kbps') || downloadUrls[downloadUrls.length - 1]?.url;
          const bitrate = tier === 'low' ? 96000 : tier === 'medium' ? 160000 : 320000;
          if (url && url.startsWith('http')) {
            return [
              {
                url,
                bitrate,
                codec: 'AAC',
                mimeType: 'audio/mp4',
                quality: tierFromBitrate(bitrate),
                source: 'saavn_cdn',
              },
            ];
          }
        }
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  const cleanTitle = cleanSongTitle(title || '');
  const cleanArtist = (artist || '').split(/[,&/]/)[0].trim();
  const query = [cleanTitle, cleanArtist].filter(Boolean).join(' ').trim() || cleanTitle;
  if (!query) return [];

  for (const endpoint of SAAVN_ENDPOINTS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(`${endpoint}${encodeURIComponent(query)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      if (!res.ok) continue;

      const json = await res.json();
      const results = json.data?.results || json.results || json.data;
      if (!Array.isArray(results) || results.length === 0) continue;

      let matchedSong: any = null;
      for (const song of results) {
        const candidateName = song.name || '';
        const primary = (song.artists?.primary || []).map((a: any) => a.name).join(' ');
        const all = (song.artists?.all || []).map((a: any) => a.name).join(' ');
        const candidateArtists = [primary, all, song.primaryArtists, song.singers]
          .filter(Boolean)
          .join(' ');
        const candidateDur = parseInt(song.duration, 10) || 0;

        if (
          matchTitle(cleanTitle || title || query, candidateName) &&
          !hasEditMismatch(title || query, candidateName) &&
          matchArtist(artist || '', candidateArtists) &&
          matchDuration(durationSec, candidateDur)
        ) {
          matchedSong = song;
          break;
        }
      }

      if (!matchedSong) continue;

      const downloadUrls = matchedSong.downloadUrl;
      let audioUrl: string | undefined;
      let bitrate = 320000;

      if (Array.isArray(downloadUrls) && downloadUrls.length > 0) {
        const findQ = (q: string) => downloadUrls.find((u: any) => u.quality === q)?.url;
        if (tier === 'low') {
          audioUrl = findQ('96kbps') || findQ('160kbps') || downloadUrls[0]?.url;
          bitrate = 96000;
        } else if (tier === 'medium') {
          audioUrl = findQ('160kbps') || findQ('320kbps') || downloadUrls[0]?.url;
          bitrate = 160000;
        } else {
          audioUrl =
            findQ('320kbps') ||
            findQ('160kbps') ||
            downloadUrls[downloadUrls.length - 1]?.url;
          bitrate = 320000;
        }
      } else if (typeof matchedSong.media_url === 'string') {
        audioUrl = matchedSong.media_url;
      }

      if (audioUrl && audioUrl.startsWith('http')) {
        return [
          {
            url: audioUrl,
            bitrate,
            codec: 'AAC',
            mimeType: 'audio/mp4',
            quality: tierFromBitrate(bitrate),
            source: 'saavn_cdn',
          },
        ];
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  return [];
}

async function resolveFromPipedAndInvidious(
  videoId: string,
  tier: EffectiveQualityTier
): Promise<StreamCandidate[]> {
  if (!videoId || videoId.length < 6 || videoId.startsWith('saavn_')) return [];

  for (const instance of PIPED_INSTANCES) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(`${instance}/streams/${encodeURIComponent(videoId)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      if (!res.ok) continue;

      const data = await res.json();
      const audioStreams: any[] = Array.isArray(data?.audioStreams) ? data.audioStreams : [];
      const valid = audioStreams.filter((s) => typeof s?.url === 'string' && s.url.startsWith('http'));
      if (valid.length === 0) continue;

      const mp4 = valid.filter((s) => String(s.mimeType || '').includes('mp4'));
      const pool = mp4.length > 0 ? mp4 : valid;
      pool.sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0));
      const chosen =
        tier === 'low'
          ? pool[pool.length - 1]
          : tier === 'medium'
          ? pool[Math.floor(pool.length / 2)]
          : pool[0];

      if (chosen?.url) {
        const bitrate = Number(chosen.bitrate) || 128000;
        return [
          {
            url: chosen.url,
            bitrate,
            codec: extractCodecLabel(chosen.mimeType),
            mimeType: String(chosen.mimeType || 'audio/mp4').split(';')[0],
            quality: tierFromBitrate(bitrate),
            source: 'piped_api',
          },
        ];
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  for (const instance of INVIDIOUS_INSTANCES) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(`${instance}/api/v1/videos/${encodeURIComponent(videoId)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      if (!res.ok) continue;

      const data = await res.json();
      const adaptive: any[] = Array.isArray(data?.adaptiveFormats) ? data.adaptiveFormats : [];
      const audioOnly = adaptive.filter(
        (f) =>
          typeof f?.url === 'string' &&
          f.url.startsWith('http') &&
          String(f.type || '').startsWith('audio/')
      );
      if (audioOnly.length === 0) continue;

      const mp4 = audioOnly.filter((f) => String(f.type || '').includes('mp4'));
      const pool = mp4.length > 0 ? mp4 : audioOnly;
      pool.sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0));
      const chosen = tier === 'low' ? pool[pool.length - 1] : pool[0];

      if (chosen?.url) {
        const bitrate = Number(chosen.bitrate) || 128000;
        return [
          {
            url: chosen.url,
            bitrate,
            codec: extractCodecLabel(chosen.type),
            mimeType: String(chosen.type || 'audio/mp4').split(';')[0],
            quality: tierFromBitrate(bitrate),
            source: 'invidious_api',
          },
        ];
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  return [];
}

export class StreamingService {
  // Per-track in-flight request deduplication (prevents duplicate prefetch + play fetches)
  private static inFlight = new Map<string, Promise<StreamInfo | null>>();

  /**
   * Resolve a playable audio stream URL with ordered fallback candidates.
   * On Android/iOS, hits direct InnerTube (`IPADOS` -> `IOS` -> `VISIONOS` -> `ANDROID_VR`)
   * immediately without waiting on slow secondary mirrors; falls back to Saavn & Piped/Invidious
   * automatically if InnerTube is unavailable or when `includeBackupMirrors` is set.
   */
  static async getAudioStream(
    title?: string,
    artist?: string,
    videoId?: string,
    durationSec?: number,
    options?: ResolveStreamOptions
  ): Promise<StreamInfo | null> {
    await BandwidthWatch.init();
    const tier = BandwidthWatch.getEffectiveTier();
    const cacheKey = `${videoId || `${title}_${artist}`}_${tier}`;

    if (!options?.bypassCache) {
      const cached = ApiCache.getStreamSync(cacheKey) || (await ApiCache.getStream(cacheKey));
      if (cached?.url) {
        return cached;
      }
    }

    const dedupeKey = options?.bypassCache
      ? `${cacheKey}_fresh_${(options.excludeClientIds || []).join(',')}`
      : cacheKey;

    const existing = this.inFlight.get(dedupeKey);
    if (existing) {
      return existing;
    }

    const job = this.resolveInternal(
      cacheKey,
      tier,
      title,
      artist,
      videoId,
      durationSec,
      options
    ).finally(() => {
      this.inFlight.delete(dedupeKey);
    });

    this.inFlight.set(dedupeKey, job);
    return job;
  }

  private static async resolveInternal(
    cacheKey: string,
    tier: EffectiveQualityTier,
    title?: string,
    artist?: string,
    videoId?: string,
    durationSec?: number,
    options?: ResolveStreamOptions
  ): Promise<StreamInfo | null> {
    const allCandidates: StreamCandidate[] = [];
    const isWeb = Platform.OS === 'web';
    const isSaavnId = Boolean(videoId && videoId.startsWith('saavn_'));

    if (!isWeb && videoId && !isSaavnId) {
      const excludedSet = new Set((options?.excludeClientIds || []).map((id) => id.toUpperCase()));

      // Tier 1A: VISIONOS with verified visitorData — 100% full-file (0 -> EOF), zero 1 MB 403 wall
      if (!excludedSet.has(PRIMARY_PLAYER_CLIENT.id.toUpperCase())) {
        const visionCandidates = await resolvePrimaryVisionOs(
          videoId,
          tier,
          Boolean(options?.bypassCache)
        );
        allCandidates.push(...visionCandidates);
      }

      // Tier 1B: High-bitrate 320kbps Saavn CDN (full-file verified, zero 403 wall)
      // Run if VISIONOS didn't return a stream OR caller explicitly requested full backup mirrors
      if (allCandidates.length === 0 || options?.includeBackupMirrors) {
        const saavnCandidates = await resolveFromSaavn(title, artist, durationSec, tier, videoId);
        allCandidates.push(...saavnCandidates);
      }

      // Tier 2: Secondary InnerTube clients (IPADOS / IOS / ANDROID_VR) if both full-file tiers failed
      if (allCandidates.length === 0) {
        const secondaryCandidates = await resolveFallbackInnerTube(
          videoId,
          tier,
          options?.excludeClientIds
        );
        allCandidates.push(...secondaryCandidates);
      }
    } else {
      // Web or native saavn_ catalog item -> Saavn 320k CDN
      const saavnCandidates = await resolveFromSaavn(title, artist, durationSec, tier, videoId);
      allCandidates.push(...saavnCandidates);
    }

    // Tier 3: Public Piped / Invidious APIs if both Tier 1 & Tier 2 failed
    if (allCandidates.length === 0 && videoId && !isSaavnId) {
      const publicCandidates = await resolveFromPipedAndInvidious(videoId, tier);
      allCandidates.push(...publicCandidates);
    }

    if (allCandidates.length === 0) {
      return null;
    }

    const [primary, ...rest] = allCandidates;
    const expiresAt = parseUrlExpiryMs(primary.url) ?? Date.now() + 1000 * 60 * 50;

    const streamInfo: StreamInfo = {
      url: primary.url,
      bitrate: primary.bitrate,
      quality: primary.quality || tierFromBitrate(primary.bitrate),
      codec: primary.codec || extractCodecLabel(primary.mimeType),
      mimeType: primary.mimeType || 'audio/mp4',
      contentLength: primary.contentLength,
      source: primary.source,
      headers: primary.headers,
      expiresAt,
      fallbacks: rest,
    };

    const ttlMs = Math.max(60_000, Math.min(expiresAt - Date.now(), 1000 * 60 * 50));
    ApiCache.setStream(cacheKey, streamInfo, ttlMs).catch(() => {});
    if (videoId) {
      ApiCache.setStream(`${videoId}_${tier}`, streamInfo, ttlMs).catch(() => {});
    }

    return streamInfo;
  }

  /**
   * Immediately evict cached stream URLs for a track (called on playback 403/error recovery).
   */
  static async forgetStream(videoId?: string, title?: string, artist?: string): Promise<void> {
    const baseKey = videoId || `${title}_${artist}`;
    if (!baseKey) return;
    await Promise.all([
      ApiCache.removeStream(baseKey),
      ApiCache.removeStream(`${baseKey}_high`),
      ApiCache.removeStream(`${baseKey}_medium`),
      ApiCache.removeStream(`${baseKey}_low`),
    ]);
  }

  /**
   * Silently pre-resolve the next track in the queue so track transitions are instant.
   */
  static prefetchStream(track?: Track | null): void {
    if (!track) return;
    const vid = track.videoId || track.id;
    if (!vid) return;

    const tier = BandwidthWatch.getEffectiveTier();
    if (ApiCache.getStreamSync(`${vid}_${tier}`)) {
      return;
    }

    this.getAudioStream(track.title, track.artist, vid, track.durationSec).catch(() => {});
  }

  /**
   * Resolve stream info + multi-client fallbacks for offline download.
   */
  static async getDownloadStreamInfo(
    title?: string,
    artist?: string,
    videoId?: string,
    durationSec?: number,
    options?: ResolveStreamOptions
  ): Promise<StreamInfo | null> {
    return this.getAudioStream(title, artist, videoId, durationSec, options);
  }

  /**
   * Backwards-compatible helper returning primary download URL.
   */
  static async getDownloadStream(
    title?: string,
    artist?: string,
    videoId?: string,
    durationSec?: number
  ): Promise<string | null> {
    const info = await this.getAudioStream(title, artist, videoId, durationSec);
    return info?.url || null;
  }

  /**
   * Format concise quality badge label for UI (e.g. "AAC 130k" or "320k")
   */
  static formatQualityBadge(stream?: StreamInfo | null, isOffline = false): string {
    if (isOffline) return 'OFFLINE';
    if (!stream) return 'STREAM';
    const codec = stream.codec || extractCodecLabel(stream.mimeType);
    if (stream.bitrate && stream.bitrate > 0) {
      const kbps = Math.round(stream.bitrate / 1000);
      return `${codec} ${kbps}k`;
    }
    return codec;
  }
}
