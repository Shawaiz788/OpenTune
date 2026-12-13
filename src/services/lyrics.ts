/**
 * Lyrics Service - Synchronized and Plain Lyrics via LRCLib, Lyrics.ovh & Saavn Engine
 */
import { LyricsData, LyricLine } from '../types/music';
import { ApiCache } from './cache';

export class LyricsService {
  private static baseURL = 'https://lrclib.net/api';
  private static userAgent = 'OpenTune/1.0.0 (https://github.com/Shawaiz788/OpenTune)';

  /**
   * Sanitizes title and artist strings to match metadata in lyrics databases
   */
  static cleanTitleAndArtist(rawTitle: string, rawArtist: string): { title: string; artist: string } {
    let title = rawTitle || '';
    let artist = rawArtist || '';

    // Handle "Artist - Title" embedded patterns in YouTube titles
    if (title.includes(' - ')) {
      const parts = title.split(' - ');
      if (parts.length >= 2) {
        if (!artist || artist === 'Artist' || artist.toLowerCase() === 'various artists') {
          artist = parts[0].trim();
        }
        title = parts.slice(1).join(' - ').trim();
      }
    }

    // Strip out video tags, noise, and featured artists in brackets
    title = title
      .replace(/[\(\[][^\)\]]*(?:official|video|audio|lyrics|hd|4k|visualizer|remastered|explicit|version|topic|music|prod|live)[^\)\]]*[\)\]]/gi, '')
      .replace(/[\(\[](?:feat|ft)\.?\s+[^\)\]]+[\)\]]/gi, '')
      .replace(/\s*-\s*(?:official|music|video|audio|lyrics|hd|4k|visualizer).*/gi, '')
      .replace(/\|\s*.*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    artist = artist
      .replace(/ - Topic$/i, '')
      .replace(/,.*$/, '')
      .replace(/\s*feat\..*$/i, '')
      .replace(/\s*ft\..*$/i, '')
      .trim();

    return { title, artist };
  }

  /**
   * Fetches synchronized LRC and plain-text lyrics for a track
   */
  static async getLyrics(rawTitle: string, rawArtist: string, durationSec?: number): Promise<LyricsData> {
    if (!rawTitle) return { success: false };

    const { title, artist } = this.cleanTitleAndArtist(rawTitle, rawArtist);
    const cacheKey = `${title}_${artist}`;

    // Instant cache check
    const cached = await ApiCache.getLyrics(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      const headers = { 'User-Agent': this.userAgent, Accept: 'application/json' };

      // Fire LRCLib (exact + search) and plain-text fallbacks concurrently (Square parallel lyrics strategy)
      const fetchLrclib = async (): Promise<LyricsData | null> => {
        try {
          let url = `${this.baseURL}/get?track_name=${encodeURIComponent(
            title
          )}&artist_name=${encodeURIComponent(artist)}`;
          if (durationSec && durationSec > 0) url += `&duration=${Math.round(durationSec)}`;

          let response = await fetch(url, { headers });
          let data = response.ok ? await response.json() : null;

          if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
            const searchUrl = `${this.baseURL}/search?q=${encodeURIComponent(
              `${title} ${artist}`
            )}`;
            response = await fetch(searchUrl, { headers });
            if (response.ok) {
              const results = await response.json();
              if (Array.isArray(results) && results.length > 0) {
                data = results.find((r: any) => r.syncedLyrics) || results[0];
              }
            }
          }

          if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
            const searchTitleUrl = `${this.baseURL}/search?track_name=${encodeURIComponent(
              title
            )}`;
            response = await fetch(searchTitleUrl, { headers });
            if (response.ok) {
              const results = await response.json();
              if (Array.isArray(results) && results.length > 0) {
                data = results.find((r: any) => r.syncedLyrics) || results[0];
              }
            }
          }

          if (data && (data.syncedLyrics || data.plainLyrics)) {
            return {
              success: true,
              trackName: data.trackName || title,
              artistName: data.artistName || artist,
              plainLyrics: data.plainLyrics || undefined,
              syncedLyrics: data.syncedLyrics ? this.parseLRC(data.syncedLyrics) : undefined,
              rawSynced: data.syncedLyrics || undefined,
            };
          }
          return null;
        } catch {
          return null;
        }
      };

      const fetchOvh = async (): Promise<LyricsData | null> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const ovhUrl = `https://api.lyrics.ovh/v1/${encodeURIComponent(
            artist
          )}/${encodeURIComponent(title)}`;
          const ovhRes = await fetch(ovhUrl, { signal: controller.signal });
          clearTimeout(timer);
          if (ovhRes.ok) {
            const ovhData = await ovhRes.json();
            if (ovhData.lyrics) {
              return {
                success: true,
                trackName: title,
                artistName: artist,
                plainLyrics: ovhData.lyrics,
              };
            }
          }
          return null;
        } catch {
          clearTimeout(timer);
          return null;
        }
      };

      const fetchSaavnLyrics = async (): Promise<LyricsData | null> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const saavnSearch = await fetch(
            `https://saavn-api-zeta.vercel.app/api/search/songs?query=${encodeURIComponent(
              `${title} ${artist}`
            )}`,
            { signal: controller.signal }
          );
          clearTimeout(timer);
          if (!saavnSearch.ok) return null;
          const sJson = await saavnSearch.json();
          const first = sJson.data?.results?.[0];
          if (first && (first.hasLyrics === 'true' || first.hasLyrics === true)) {
            const lRes = await fetch(
              `https://saavn-api-zeta.vercel.app/api/lyrics?id=${first.id}`
            );
            if (lRes.ok) {
              const lJson = await lRes.json();
              if (lJson.data?.lyrics) {
                const cleanPlain = lJson.data.lyrics
                  .replace(/<br\s*[/]?>/gi, '\n')
                  .replace(/<[^>]*>/g, '');
                return {
                  success: true,
                  trackName: title,
                  artistName: artist,
                  plainLyrics: cleanPlain,
                };
              }
            }
          }
          return null;
        } catch {
          clearTimeout(timer);
          return null;
        }
      };

      const [lrcResult, ovhResult, saavnResult] = await Promise.all([
        fetchLrclib(),
        fetchOvh(),
        fetchSaavnLyrics(),
      ]);

      // Rank synced > plain
      const best =
        (lrcResult?.syncedLyrics?.length ? lrcResult : null) ||
        lrcResult ||
        ovhResult ||
        saavnResult;

      if (best?.success) {
        ApiCache.setLyrics(cacheKey, best).catch(() => {});
        return best;
      }

      return { success: false };
    } catch {
      return { success: false };
    }
  }

  /**
   * Parses LRC formatted timestamp string into array of timestamped lines
   * e.g. [01:23.45] Some lyric text -> { timeMs: 83450, text: "Some lyric text" }
   */
  static parseLRC(lrcString: string): LyricLine[] {
    if (!lrcString) return [];
    const lines = lrcString.split('\n');
    const result: LyricLine[] = [];

    const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

    for (const line of lines) {
      const match = line.match(timeRegex);
      if (match) {
        const minutes = parseInt(match[1], 10);
        const seconds = parseInt(match[2], 10);
        const fraction = match[3];
        const ms = fraction.length === 2 ? parseInt(fraction, 10) * 10 : parseInt(fraction, 10);
        const totalMs = (minutes * 60 + seconds) * 1000 + ms;
        const text = (match[4] || '').trim();

        result.push({
          timeMs: totalMs,
          text: text || '♪',
        });
      }
    }

    return result.sort((a, b) => a.timeMs - b.timeMs);
  }
}
