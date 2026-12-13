/**
 * Discovery Service for Home, New Releases / Explore, Charts, and Radio
 *
 * Uses Square's exact YouTube Music architecture:
 * - Official Charts (`FEmusic_charts` + Top 100 Songs Global/US playlists) for Trending Now & Top Artists
 * - Official Home Feed (`FEmusic_home` + continuation page 2) for Fresh Drops, New Releases & Mixes
 * - Clean, deduplicated CORS-safe fallback when running on static web without a local proxy
 */
import { ytmusic } from './ytmusic';
import { isPlaceholderAvatar } from './ytmusic-parser';
import { Album, Artist, Playlist, Track } from '../types/music';

// Official YouTube Music Chart Playlist IDs (verified live)
const YT_GLOBAL_TOP_100_SONGS = 'PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i';
const YT_US_TOP_100_SONGS = 'PL4fGSI1pDJn69On1f-8NAvX_CYlx7QyZc';
const YT_GLOBAL_DAILY_TOP_VIDEOS = 'PL4fGSI1pDJn6t3TXLGiiJdD-sZbrG3tG0';

const CURATED_TOP_ARTISTS = [
  'The Weeknd',
  'Billie Eilish',
  'Taylor Swift',
  'Drake',
  'Sabrina Carpenter',
  'Bruno Mars',
  'SZA',
  'Arijit Singh',
  'Bad Bunny',
  'Kendrick Lamar',
  'Dua Lipa',
  'Ed Sheeran',
];

/**
 * Prevent compilation spam (e.g. 8 tracks from the same "Global Grooves" album)
 * by capping repeated thumbnail URLs and deduplicating track IDs/titles.
 */
function deduplicateDiverseTracks(tracks: Track[], limit = 20): Track[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const thumbCounts = new Map<string, number>();
  const out: Track[] = [];

  for (const t of tracks) {
    if (!t?.id || !t?.title) continue;
    const normTitle = t.title.toLowerCase().trim();
    if (seenIds.has(t.id) || seenTitles.has(normTitle)) continue;

    // Normalize thumb key (strip size suffix) so identical compilation covers don't flood the row
    const thumbKey = (t.thumbnail || '').replace(/=w\d+-h\d+.*$/, '').replace(/_\d+x\d+\./, '.');
    if (thumbKey) {
      const count = thumbCounts.get(thumbKey) || 0;
      if (count >= 1) continue;
      thumbCounts.set(thumbKey, count + 1);
    }

    seenIds.add(t.id);
    seenTitles.add(normTitle);
    out.push(t);
    if (out.length >= limit) break;
  }

  return out;
}

export class DiscoveryService {
  /**
   * Fetches real Trending Now songs from YouTube Music's official Top 100 Songs charts,
   * with a clean curated playlist fallback (never raw compilation search spam).
   */
  static async getTrendingHits(): Promise<Track[]> {
    try {
      // 1. Primary (Square approach): Real YouTube Music Top 100 Songs Global & US charts
      const [globalChart, usChart] = await Promise.all([
        ytmusic.getPlaylist(YT_GLOBAL_TOP_100_SONGS).catch(() => null),
        ytmusic.getPlaylist(YT_US_TOP_100_SONGS).catch(() => null),
      ]);

      const merged: Track[] = [];
      const usTracks = usChart?.tracks || [];
      const globalTracks = globalChart?.tracks || [];
      const maxLen = Math.max(usTracks.length, globalTracks.length);

      // Interleave US + Global top charts for rich, accurate trending variety
      for (let i = 0; i < Math.min(maxLen, 20); i++) {
        if (usTracks[i]) merged.push(usTracks[i]);
        if (globalTracks[i]) merged.push(globalTracks[i]);
      }

      if (merged.length >= 6) {
        return deduplicateDiverseTracks(merged, 20);
      }

      // 2. Secondary YouTube Music Daily Top Videos chart
      const dailyChart = await ytmusic.getPlaylist(YT_GLOBAL_DAILY_TOP_VIDEOS).catch(() => null);
      if (dailyChart?.tracks && dailyChart.tracks.length >= 6) {
        return deduplicateDiverseTracks(dailyChart.tracks, 20);
      }

      // 3. CORS-safe Fallback (for static web without proxy): pull tracks from real Top 50 playlists
      const plSearch = await ytmusic.search('Top 50 English', 'playlists');
      const playlists = (plSearch.results || []) as Playlist[];
      const fallbackTracks: Track[] = [];

      for (const pl of playlists.slice(0, 2)) {
        const pid = pl.playlistId || pl.id;
        if (!pid) continue;
        const loaded = await ytmusic.getPlaylist(pid).catch(() => null);
        if (loaded?.tracks?.length) {
          fallbackTracks.push(...loaded.tracks);
        }
        if (fallbackTracks.length >= 20) break;
      }

      if (fallbackTracks.length > 0) {
        return deduplicateDiverseTracks(fallbackTracks, 20);
      }

      const rawSearch = await ytmusic.search('Top 50 Hits', 'songs');
      return deduplicateDiverseTracks((rawSearch.results || []) as Track[], 20);
    } catch {
      return [];
    }
  }

  /**
   * Fetches Quick Picks from YouTube Music's real Global/US charts (distinct slice) or curated hits.
   */
  static async getQuickPicks(): Promise<Track[]> {
    try {
      const globalChart = await ytmusic.getPlaylist(YT_GLOBAL_TOP_100_SONGS).catch(() => null);
      if (globalChart?.tracks && globalChart.tracks.length >= 12) {
        // Use a distinct slice so Quick Picks and Trending Now feel fresh and non-repetitive
        return deduplicateDiverseTracks(globalChart.tracks.slice(6, 24), 6);
      }

      const plSearch = await ytmusic.search('Trending Today', 'playlists');
      const firstPl = (plSearch.results || [])[0] as Playlist | undefined;
      if (firstPl?.playlistId || firstPl?.id) {
        const loaded = await ytmusic
          .getPlaylist(firstPl.playlistId || firstPl.id)
          .catch(() => null);
        if (loaded?.tracks?.length) {
          return deduplicateDiverseTracks(loaded.tracks, 6);
        }
      }

      const results = await ytmusic.search('Billie Eilish The Weeknd Sabrina Carpenter', 'songs');
      return deduplicateDiverseTracks((results.results || []) as Track[], 6);
    } catch {
      return [];
    }
  }

  /**
   * Fetches real New Releases from YouTube Music Home (`FEmusic_home` + continuation)
   * with fallback to album search.
   */
  static async getNewReleases(): Promise<Album[]> {
    try {
      const sections = await ytmusic.getHomeSections();
      const albums: Album[] = [];
      for (const s of sections) {
        if (s.albums.length > 0) {
          albums.push(...s.albums);
        }
      }
      if (albums.length >= 4) {
        return albums.slice(0, 12);
      }

      const results = await ytmusic.search('New Music Albums', 'albums');
      return (results.results || []).filter((r: any) => r.id && r.title).slice(0, 10) as Album[];
    } catch {
      return [];
    }
  }

  /**
   * Fetches Fresh Tracks for the New / Explore SongPages section.
   */
  static async getFreshTracks(): Promise<Track[]> {
    try {
      const usChart = await ytmusic.getPlaylist(YT_US_TOP_100_SONGS).catch(() => null);
      if (usChart?.tracks && usChart.tracks.length >= 16) {
        return deduplicateDiverseTracks(usChart.tracks.slice(4, 30), 16);
      }

      const plSearch = await ytmusic.search('New Releases Pop', 'playlists');
      const firstPl = (plSearch.results || [])[0] as Playlist | undefined;
      if (firstPl?.playlistId || firstPl?.id) {
        const loaded = await ytmusic
          .getPlaylist(firstPl.playlistId || firstPl.id)
          .catch(() => null);
        if (loaded?.tracks?.length) {
          return deduplicateDiverseTracks(loaded.tracks, 16);
        }
      }

      const results = await ytmusic.search('New Releases Songs', 'songs');
      return deduplicateDiverseTracks((results.results || []) as Track[], 16);
    } catch {
      return [];
    }
  }

  /**
   * Fetches Featured Playlists from `FEmusic_home` (Song Mixes) & `FEmusic_charts`,
   * falling back to curated playlist search.
   */
  static async getFeaturedPlaylists(): Promise<Playlist[]> {
    try {
      const [sections, charts] = await Promise.all([
        ytmusic.getHomeSections(),
        ytmusic.getCharts(),
      ]);

      const playlists: Playlist[] = [...charts.chartPlaylists];
      for (const s of sections) {
        playlists.push(...s.playlists);
      }

      const seen = new Set<string>();
      const unique = playlists.filter((p) => {
        if (!p.id || !p.title || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });

      if (unique.length >= 4) {
        return unique.slice(0, 12);
      }

      const general = await ytmusic.search('Top Hits', 'playlists');
      return (general.results || []).slice(0, 10) as Playlist[];
    } catch {
      return [];
    }
  }

  /**
   * Fetches real Popular Artists with guaranteed genuine portraits (ZERO placeholder microphones!):
   * 1. Primary (Square approach): Official YouTube Music `FEmusic_charts` Top Artists (US + Global)
   * 2. Fallback: Resolves real chart-topping artists individually, strictly filtering out placeholder icons.
   */
  static async getTopArtists(): Promise<Artist[]> {
    try {
      // 1. Primary: Official YouTube Music Top Artists from FEmusic_charts (US + Global)
      const [usCharts, globalCharts] = await Promise.all([
        ytmusic.getCharts('US'),
        ytmusic.getCharts(),
      ]);

      const merged: Artist[] = [];
      const seen = new Set<string>();
      const maxLen = Math.max(usCharts.topArtists.length, globalCharts.topArtists.length);

      for (let i = 0; i < maxLen && merged.length < 16; i++) {
        for (const candidate of [usCharts.topArtists[i], globalCharts.topArtists[i]]) {
          if (
            candidate &&
            candidate.id &&
            candidate.name &&
            candidate.thumbnail &&
            !isPlaceholderAvatar(candidate.thumbnail) &&
            !seen.has(candidate.name.toLowerCase())
          ) {
            seen.add(candidate.name.toLowerCase());
            merged.push(candidate);
          }
        }
      }

      if (merged.length >= 6) {
        return merged;
      }

      // 2. CORS-safe Fallback (static web without proxy): resolve real top artists individually
      // so we NEVER get fake fan/collab accounts with placeholder microphone avatars!
      const resolved = await Promise.all(
        CURATED_TOP_ARTISTS.map(async (artistName) => {
          try {
            const res = await ytmusic.search(artistName, 'artists');
            const list = (res.results || []) as Artist[];
            // Require a real non-placeholder portrait AND close name match
            const exactWithPhoto = list.find(
              (a) =>
                a?.thumbnail &&
                !isPlaceholderAvatar(a.thumbnail) &&
                a.name?.toLowerCase().trim() === artistName.toLowerCase()
            );
            const anyWithPhoto = list.find(
              (a) =>
                a?.thumbnail &&
                !isPlaceholderAvatar(a.thumbnail) &&
                a.name?.toLowerCase().includes(artistName.toLowerCase().split(' ')[0])
            );
            return exactWithPhoto || anyWithPhoto || null;
          } catch {
            return null;
          }
        })
      );

      const cleanFallback: Artist[] = [];
      const seenNames = new Set<string>();
      for (const a of resolved) {
        if (a && a.thumbnail && !seenNames.has(a.name.toLowerCase())) {
          seenNames.add(a.name.toLowerCase());
          cleanFallback.push(a);
        }
      }

      return cleanFallback;
    } catch {
      return [];
    }
  }

  /**
   * Generates dynamic radio tracks starting from a videoId, title, or artist
   */
  static async getRadioTracks(
    videoId?: string,
    title?: string,
    artist?: string
  ): Promise<Track[]> {
    try {
      if (videoId) {
        const radio = await ytmusic.getWatchPlaylist(videoId, undefined, true, false, 25);
        if (radio.tracks && radio.tracks.length > 1) {
          return radio.tracks;
        }
      }
      const query = artist ? `${artist} songs` : title ? `${title} hits` : 'Trending Pop Songs';
      const searchRes = await ytmusic.search(query, 'songs');
      return deduplicateDiverseTracks((searchRes.results || []) as Track[], 20);
    } catch {
      return [];
    }
  }
}
