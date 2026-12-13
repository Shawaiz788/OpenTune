/**
 * Discovery Service for Home, New Releases / Explore, Charts, and Radio
 */
import { ytmusic } from './ytmusic';
import { Album, Playlist, Track } from '../types/music';

export class DiscoveryService {
  static async getTrendingHits(): Promise<Track[]> {
    try {
      const results = await ytmusic.search('Global Top Hits', 'songs');
      return (results.results || []).filter((r: any) => r.id && r.title) as Track[];
    } catch {
      return [];
    }
  }

  static async getQuickPicks(): Promise<Track[]> {
    try {
      const results = await ytmusic.search('Popular Music Hits', 'songs');
      return (results.results || []).slice(0, 8) as Track[];
    } catch {
      return [];
    }
  }

  static async getNewReleases(): Promise<Album[]> {
    try {
      const results = await ytmusic.search('New Music Albums', 'albums');
      return (results.results || []).filter((r: any) => r.id && r.title).slice(0, 10) as Album[];
    } catch {
      return [];
    }
  }

  static async getFreshTracks(): Promise<Track[]> {
    try {
      const results = await ytmusic.search('New Releases Songs', 'songs');
      return (results.results || []).filter((r: any) => r.id && r.title).slice(0, 16) as Track[];
    } catch {
      return [];
    }
  }

  static async getFeaturedPlaylists(): Promise<Playlist[]> {
    try {
      const results = await ytmusic.search('Today Top Hits', 'featured_playlists');
      if (results.results && results.results.length > 0) {
        return results.results.slice(0, 10) as Playlist[];
      }
      const general = await ytmusic.search('Top Hits', 'playlists');
      return (general.results || []).slice(0, 10) as Playlist[];
    } catch {
      return [];
    }
  }

  static async getTopArtists(): Promise<any[]> {
    try {
      const results = await ytmusic.search('The Weeknd Taylor Swift Drake', 'artists');
      if (results.results && results.results.length > 0) {
        return results.results.slice(0, 12);
      }
      const fallback = await ytmusic.search('Top Artists', 'artists');
      return (fallback.results || []).slice(0, 12);
    } catch {
      return [];
    }
  }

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
      return (searchRes.results || []).filter((r: any) => r.id && r.title) as Track[];
    } catch {
      return [];
    }
  }
}
