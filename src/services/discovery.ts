/**
 * Discovery Service for Home Feeds, Charts, and Radio
 */
import { ytmusic } from './ytmusic';
import { Track } from '../types/music';

export class DiscoveryService {
  /**
   * Fetches trending hits for the Home screen
   */
  static async getTrendingHits(): Promise<Track[]> {
    try {
      const results = await ytmusic.search('Top Hits 2026 Today', 'songs');
      return (results.results || []).filter((r: any) => r.id && r.title) as Track[];
    } catch {
      return [];
    }
  }

  /**
   * Fetches quick picks based on popular songs
   */
  static async getQuickPicks(): Promise<Track[]> {
    try {
      const results = await ytmusic.search('Popular Songs Today', 'songs');
      return (results.results || []).slice(0, 6) as Track[];
    } catch {
      return [];
    }
  }

  /**
   * Fetches featured playlists for Home screen
   */
  static async getFeaturedPlaylists(): Promise<any[]> {
    try {
      const results = await ytmusic.search('Today Hits playlist', 'featured_playlists');
      if (results.results && results.results.length > 0) {
        return results.results.slice(0, 10);
      }
      const general = await ytmusic.search('Spotify Hits playlist', 'playlists');
      return (general.results || []).slice(0, 10);
    } catch {
      return [];
    }
  }

  /**
   * Fetches top artists for Home screen
   */
  static async getTopArtists(): Promise<any[]> {
    try {
      const results = await ytmusic.search('popular artist', 'artists');
      return (results.results || []).slice(0, 10);
    } catch {
      return [];
    }
  }

  /**
   * Generates dynamic radio tracks starting from a videoId
   */
  static async getRadioTracks(videoId: string): Promise<Track[]> {
    try {
      const radio = await ytmusic.getWatchPlaylist(videoId, undefined, true, false, 30);
      return radio.tracks || [];
    } catch {
      return [];
    }
  }
}
