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
      const general = await ytmusic.search('Top Hits playlist', 'playlists');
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
   * Generates dynamic radio tracks starting from a videoId, title, or artist
   */
  static async getRadioTracks(videoId?: string, title?: string, artist?: string): Promise<Track[]> {
    try {
      if (videoId) {
        const radio = await ytmusic.getWatchPlaylist(videoId, undefined, true, false, 25);
        if (radio.tracks && radio.tracks.length > 1) {
          return radio.tracks;
        }
      }
      const query = artist ? `${artist} songs` : title ? `${title} radio` : 'Trending Pop Songs';
      const searchRes = await ytmusic.search(query, 'songs');
      return (searchRes.results || []).filter((r: any) => r.id && r.title) as Track[];
    } catch {
      return [];
    }
  }
}
