/**
 * Cross-Platform Playlist & Link Import Service
 *
 * Supports:
 * 1. Spotify Public Playlists, Albums & Tracks (zero API key — parses Spotify embed `__NEXT_DATA__`)
 * 2. YouTube & YouTube Music Playlists (`playlist?list=...`)
 * 3. Plain-text Tracklists & M3U / CSV (`Artist - Title`, `#EXTINF`, or `Title, Artist`)
 *
 * Track matching uses Square's `SongCounterparts` edit-type guard (`editOf`) + squashed
 * title/artist + duration similarity so slowed/reverb/remix/live versions stay accurate.
 */
import { Platform } from 'react-native';
import { Track } from '../types/music';
import { ytmusic } from './ytmusic';

export interface ParsedLink {
  platform: 'spotify' | 'youtube';
  kind: 'playlist' | 'album' | 'track';
  id: string;
}

export interface ImportedPlaylistResult {
  title: string;
  description: string;
  thumbnail?: string;
  tracks: Track[];
  totalSourceTracks: number;
  matchedCount: number;
  sourceLabel: string;
}

export interface ImportProgress {
  stage: 'fetching' | 'matching' | 'done';
  current: number;
  total: number;
  currentTrackTitle?: string;
}

interface RawSourceTrack {
  title: string;
  artist: string;
  durationSec?: number;
}

const SQUASH_EDITS = [
  'slowed',
  'reverb',
  'spedup',
  'speedup',
  'nightcore',
  'daycore',
  'remix',
  'bassboost',
  'karaoke',
  'instrumental',
  'acapella',
  'acappella',
  'mashup',
  '8daudio',
  'extended',
  'chopped',
];

const WORD_EDITS = ['live', 'cover', '8d', 'loop', 'edit'];

function squash(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function editSetOf(title: string): Set<string> {
  const sq = squash(title);
  const lower = (title || '').toLowerCase();
  const out = new Set<string>();
  for (const tag of SQUASH_EDITS) {
    if (sq.includes(tag)) out.add(tag);
  }
  for (const word of WORD_EDITS) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(lower)) out.add(word);
  }
  return out;
}

function sameEditSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

function cleanQueryTitle(title: string): string {
  return (title || '')
    .replace(/[\(\[][^\)\]]*(?:feat|ft|official|video|audio|remaster|deluxe|version)[^\)\]]*[\)\]]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detect Spotify or YouTube Music URLs (also used in Search bar paste detection!)
 */
export function parseMusicUrl(input: string): ParsedLink | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  // Spotify URI: spotify:playlist:<id>
  const spUri = trimmed.match(/^spotify:(playlist|album|track):([a-zA-Z0-9]{10,})$/);
  if (spUri) {
    return {
      platform: 'spotify',
      kind: spUri[1] as 'playlist' | 'album' | 'track',
      id: spUri[2],
    };
  }

  // Spotify URL: https://open.spotify.com/(intl-xx/)?(playlist|album|track)/<id>
  const spUrl = trimmed.match(
    /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|track)\/([a-zA-Z0-9]{10,})/i
  );
  if (spUrl) {
    return {
      platform: 'spotify',
      kind: spUrl[1].toLowerCase() as 'playlist' | 'album' | 'track',
      id: spUrl[2],
    };
  }

  // YouTube / YouTube Music playlist URL
  const ytList = trimmed.match(/[?&]list=([a-zA-Z0-9_-]{10,})/);
  if (ytList && /youtu\.?be/i.test(trimmed)) {
    return {
      platform: 'youtube',
      kind: 'playlist',
      id: ytList[1],
    };
  }

  // YouTube / YouTube Music track URL
  const ytTrack =
    trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/);
  if (ytTrack) {
    return {
      platform: 'youtube',
      kind: 'track',
      id: ytTrack[1],
    };
  }

  return null;
}

async function fetchHtmlText(url: string): Promise<string> {
  if (Platform.OS === 'web') {
    const proxyRes = await fetch('/api/yt-proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
        },
      }),
    });
    if (!proxyRes.ok) {
      throw new Error(
        'Spotify link import on web requires running via `npx expo start -c` (dev proxy).'
      );
    }
    return await proxyRes.text();
  }

  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
  });
  if (!res.ok) {
    throw new Error(`Could not load Spotify page (HTTP ${res.status})`);
  }
  return await res.text();
}

async function fetchSpotifyEmbedEntity(kind: 'playlist' | 'album' | 'track', id: string) {
  const url = `https://open.spotify.com/embed/${kind}/${encodeURIComponent(id)}`;
  const html = await fetchHtmlText(url);

  const marker = '<script id="__NEXT_DATA__" type="application/json">';
  const start = html.indexOf(marker);
  if (start === -1) {
    throw new Error('Playlist may be private or unavailable. Make sure it is set to Public.');
  }
  const end = html.indexOf('</script>', start);
  const nextData = JSON.parse(html.slice(start + marker.length, end));
  const entity = nextData?.props?.pageProps?.state?.data?.entity;
  if (!entity) {
    throw new Error('Could not read tracks from Spotify link. Make sure the playlist is Public.');
  }
  return entity;
}

/**
 * Resolve a single raw (title, artist, durationSec) to the best playable track in OpenTune.
 */
async function matchRawTrack(raw: RawSourceTrack): Promise<Track | null> {
  const cleanTitle = cleanQueryTitle(raw.title) || raw.title;
  const primaryArtist = (raw.artist || '').split(/[,&]/)[0].trim();
  const query = [cleanTitle, primaryArtist].filter(Boolean).join(' ').trim();
  if (!query) return null;

  try {
    const res = await ytmusic.search(query, 'songs');
    const candidates = (res.results || []).filter(
      (r: any) => r && r.title && (r.id || r.videoId)
    ) as Track[];
    if (candidates.length === 0) return null;

    const targetEdits = editSetOf(raw.title);
    const targetSq = squash(cleanTitle);
    const targetArtistSq = squash(primaryArtist);

    let best: Track | null = null;
    let bestScore = -1;

    for (const cand of candidates.slice(0, 6)) {
      let score = 0;
      const candSq = squash(cleanQueryTitle(cand.title) || cand.title);
      const candEdits = editSetOf(cand.title);

      // Edit-type guard (Square SongCounterparts rule)
      if (sameEditSet(targetEdits, candEdits)) score += 4;
      else score -= 4;

      if (candSq === targetSq) score += 6;
      else if (
        Math.min(candSq.length, targetSq.length) >= 4 &&
        (candSq.includes(targetSq) || targetSq.includes(candSq))
      ) {
        score += 3;
      }

      const candArtistSq = squash(cand.artist || '');
      if (
        targetArtistSq &&
        candArtistSq &&
        (candArtistSq.includes(targetArtistSq) || targetArtistSq.includes(candArtistSq))
      ) {
        score += 4;
      }

      if (raw.durationSec && cand.durationSec) {
        const diff = Math.abs(raw.durationSec - cand.durationSec);
        if (diff <= 8) score += 3;
        else if (diff <= 20) score += 1;
        else if (diff > 60) score -= 2;
      }

      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    return best || candidates[0];
  } catch {
    return null;
  }
}

async function resolveTracksWithConcurrency(
  rawTracks: RawSourceTrack[],
  onProgress?: (p: ImportProgress) => void
): Promise<Track[]> {
  const matched: Track[] = [];
  const seen = new Set<string>();
  const batchSize = 4;

  for (let i = 0; i < rawTracks.length; i += batchSize) {
    const slice = rawTracks.slice(i, i + batchSize);
    const results = await Promise.all(slice.map((item) => matchRawTrack(item)));

    for (let j = 0; j < results.length; j++) {
      const track = results[j];
      if (track && !seen.has(track.id)) {
        seen.add(track.id);
        matched.push(track);
      }
      onProgress?.({
        stage: 'matching',
        current: Math.min(rawTracks.length, i + j + 1),
        total: rawTracks.length,
        currentTrackTitle: slice[j]?.title,
      });
    }
  }

  return matched;
}

/**
 * Parse plain-text tracklists, CSV lines, or M3U playlists into raw tracks.
 */
export function parseTextTracklist(rawText: string): RawSourceTrack[] {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#EXTM3U') && !l.startsWith('http'));

  const out: RawSourceTrack[] = [];

  for (const line of lines) {
    let cleaned = line;
    // Handle M3U #EXTINF:duration,Artist - Title
    if (cleaned.startsWith('#EXTINF:')) {
      const commaIdx = cleaned.indexOf(',');
      if (commaIdx === -1) continue;
      cleaned = cleaned.slice(commaIdx + 1).trim();
    } else if (cleaned.startsWith('#')) {
      continue;
    }

    // Strip leading numbering like "1. " or "01) "
    cleaned = cleaned.replace(/^\d+[\.\)\-]\s+/, '').trim();
    if (!cleaned) continue;

    // Split "Artist - Title" or "Title - Artist"
    const dashMatch = cleaned.split(/\s+[-–—]\s+/);
    if (dashMatch.length >= 2) {
      out.push({
        artist: dashMatch[0].trim(),
        title: dashMatch.slice(1).join(' - ').trim(),
      });
      continue;
    }

    // Split CSV "Title, Artist"
    const csvMatch = cleaned.split(',');
    if (csvMatch.length >= 2 && csvMatch[0].length > 1 && csvMatch[1].length > 1) {
      out.push({
        title: csvMatch[0].replace(/^"|"$/g, '').trim(),
        artist: csvMatch[1].replace(/^"|"$/g, '').trim(),
      });
      continue;
    }

    out.push({ title: cleaned, artist: '' });
  }

  return out.slice(0, 80);
}

export class PlaylistImportService {
  static async importFromUrl(
    url: string,
    onProgress?: (p: ImportProgress) => void
  ): Promise<ImportedPlaylistResult> {
    const parsed = parseMusicUrl(url);
    if (!parsed) {
      throw new Error(
        'Paste a valid public Spotify playlist/album link or YouTube Music playlist URL.'
      );
    }

    onProgress?.({ stage: 'fetching', current: 0, total: 1 });

    // 1. YouTube / YouTube Music Playlist
    if (parsed.platform === 'youtube') {
      if (parsed.kind === 'track') {
        const song = await ytmusic.getSong(parsed.id);
        if (!song) throw new Error('Could not resolve that YouTube track.');
        return {
          title: song.title,
          description: 'Imported from YouTube',
          thumbnail: song.highResThumbnail || song.thumbnail,
          tracks: [song],
          totalSourceTracks: 1,
          matchedCount: 1,
          sourceLabel: 'YouTube',
        };
      }

      const pl = await ytmusic.getPlaylist(parsed.id);
      if (!pl || !pl.tracks || pl.tracks.length === 0) {
        throw new Error('Could not load tracks from that YouTube playlist.');
      }

      onProgress?.({
        stage: 'done',
        current: pl.tracks.length,
        total: pl.tracks.length,
      });

      return {
        title: pl.title || 'YouTube Playlist',
        description: pl.description || 'Imported from YouTube Music',
        thumbnail: pl.thumbnail || pl.tracks[0]?.highResThumbnail,
        tracks: pl.tracks,
        totalSourceTracks: pl.tracks.length,
        matchedCount: pl.tracks.length,
        sourceLabel: 'YouTube Music',
      };
    }

    // 2. Spotify Public Playlist / Album / Track
    const entity = await fetchSpotifyEmbedEntity(parsed.kind, parsed.id);
    const title = entity.name || entity.title || 'Spotify Import';
    const cover =
      entity.coverArt?.sources?.[0]?.url ||
      entity.visualIdentity?.image?.[0]?.url ||
      undefined;

    let rawTracks: RawSourceTrack[] = [];

    if (parsed.kind === 'track') {
      const artists = Array.isArray(entity.artists)
        ? entity.artists.map((a: any) => a.name).join(', ')
        : entity.subtitle || '';
      rawTracks = [
        {
          title: entity.name || entity.title || '',
          artist: artists,
          durationSec: entity.duration ? Math.round(entity.duration / 1000) : undefined,
        },
      ];
    } else if (Array.isArray(entity.trackList)) {
      rawTracks = entity.trackList
        .filter((t: any) => t?.title)
        .map((t: any) => ({
          title: String(t.title),
          artist: String(t.subtitle || '').replace(/\u00A0/g, ' '),
          durationSec: t.duration ? Math.round(Number(t.duration) / 1000) : undefined,
        }));
    }

    if (rawTracks.length === 0) {
      throw new Error('No tracks found in this Spotify link. Ensure the playlist is public.');
    }

    const matched = await resolveTracksWithConcurrency(rawTracks, onProgress);

    onProgress?.({ stage: 'done', current: rawTracks.length, total: rawTracks.length });

    return {
      title,
      description: `Imported from Spotify · ${matched.length} of ${rawTracks.length} matched`,
      thumbnail: cover || matched[0]?.highResThumbnail || matched[0]?.thumbnail,
      tracks: matched,
      totalSourceTracks: rawTracks.length,
      matchedCount: matched.length,
      sourceLabel: 'Spotify',
    };
  }

  static async importFromText(
    playlistName: string,
    rawText: string,
    onProgress?: (p: ImportProgress) => void
  ): Promise<ImportedPlaylistResult> {
    const rawTracks = parseTextTracklist(rawText);
    if (rawTracks.length === 0) {
      throw new Error('Paste at least one song (e.g. "Artist - Song Title", one per line).');
    }

    const matched = await resolveTracksWithConcurrency(rawTracks, onProgress);
    onProgress?.({ stage: 'done', current: rawTracks.length, total: rawTracks.length });

    return {
      title: playlistName.trim() || 'Imported Playlist',
      description: `Imported from tracklist · ${matched.length} of ${rawTracks.length} matched`,
      thumbnail: matched[0]?.highResThumbnail || matched[0]?.thumbnail,
      tracks: matched,
      totalSourceTracks: rawTracks.length,
      matchedCount: matched.length,
      sourceLabel: 'Tracklist',
    };
  }
}
