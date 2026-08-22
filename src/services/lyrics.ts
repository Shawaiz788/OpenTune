/**
 * Lyrics Service - Synchronized and Plain Lyrics via LRCLib
 */
import { LyricsData, LyricLine } from '../types/music';

export class LyricsService {
  private static baseURL = 'https://lrclib.net/api';

  static async getLyrics(title: string, artist: string, durationSec?: number): Promise<LyricsData> {
    if (!title || !artist) return { success: false };

    // Clean up title (remove "Official Music Video", "(Audio)", etc.)
    const cleanTitle = title
      .replace(/\s*[\(\[](?:official|music|video|audio|lyrics|hd|4k|visualizer|remastered|explicit)[\)\]]/gi, '')
      .replace(/\s*-\s*(?:official|music|video|audio|lyrics|hd|4k|visualizer).*/gi, '')
      .trim();

    try {
      let url = `${this.baseURL}/get?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(artist)}`;
      if (durationSec) url += `&duration=${Math.round(durationSec)}`;

      let response = await fetch(url);
      let data = await response.json();

      // If exact match not found, try search
      if (!data || data.statusCode === 404) {
        const searchUrl = `${this.baseURL}/search?q=${encodeURIComponent(`${cleanTitle} ${artist}`)}`;
        response = await fetch(searchUrl);
        const results = await response.json();
        if (Array.isArray(results) && results.length > 0) {
          data = results[0];
        }
      }

      if (!data || data.statusCode) {
        return { success: false };
      }

      const syncedLyrics = data.syncedLyrics ? this.parseLRC(data.syncedLyrics) : undefined;

      return {
        success: true,
        trackName: data.trackName,
        artistName: data.artistName,
        plainLyrics: data.plainLyrics || undefined,
        syncedLyrics,
        rawSynced: data.syncedLyrics || undefined,
      };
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
