/**
 * Local Storage Service for Library, Liked Songs, and Custom Playlists
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Track, Playlist } from '../types/music';

const KEYS = {
  LIKED_TRACKS: 'spotify_liked_tracks',
  CUSTOM_PLAYLISTS: 'spotify_custom_playlists',
  RECENTLY_PLAYED: 'spotify_recently_played',
  LAST_STATE: 'spotify_last_playback_state',
};

export class StorageService {
  /**
   * Liked Tracks
   */
  static async getLikedTracks(): Promise<Track[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.LIKED_TRACKS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static async toggleLikeTrack(track: Track): Promise<boolean> {
    try {
      const current = await this.getLikedTracks();
      const exists = current.some((t) => t.id === track.id);
      let updated: Track[];

      if (exists) {
        updated = current.filter((t) => t.id !== track.id);
      } else {
        updated = [track, ...current];
      }

      await AsyncStorage.setItem(KEYS.LIKED_TRACKS, JSON.stringify(updated));
      return !exists;
    } catch {
      return false;
    }
  }

  static async isTrackLiked(trackId: string): Promise<boolean> {
    try {
      const current = await this.getLikedTracks();
      return current.some((t) => t.id === trackId);
    } catch {
      return false;
    }
  }

  /**
   * Custom Playlists
   */
  static async getCustomPlaylists(): Promise<Playlist[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.CUSTOM_PLAYLISTS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static async createPlaylist(title: string, description?: string): Promise<Playlist> {
    const playlists = await this.getCustomPlaylists();
    const newPlaylist: Playlist = {
      id: `custom_${Date.now()}`,
      playlistId: `custom_${Date.now()}`,
      title,
      description: description || 'Custom playlist created by you',
      author: 'You',
      trackCount: 0,
      tracks: [],
      isCustom: true,
      createdAt: Date.now(),
    };

    const updated = [newPlaylist, ...playlists];
    await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(updated));
    return newPlaylist;
  }

  static async addTrackToPlaylist(playlistId: string, track: Track): Promise<boolean> {
    try {
      const playlists = await this.getCustomPlaylists();
      const index = playlists.findIndex((p) => p.id === playlistId || p.playlistId === playlistId);
      if (index === -1) return false;

      const p = playlists[index];
      const tracks = p.tracks || [];
      if (tracks.some((t) => t.id === track.id)) return true; // Already exists

      const updatedTracks = [...tracks, track];
      playlists[index] = {
        ...p,
        tracks: updatedTracks,
        trackCount: updatedTracks.length,
        thumbnail: p.thumbnail || track.thumbnail,
      };

      await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(playlists));
      return true;
    } catch {
      return false;
    }
  }

  static async removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<boolean> {
    try {
      const playlists = await this.getCustomPlaylists();
      const index = playlists.findIndex((p) => p.id === playlistId);
      if (index === -1) return false;

      const p = playlists[index];
      const updatedTracks = (p.tracks || []).filter((t) => t.id !== trackId);
      playlists[index] = {
        ...p,
        tracks: updatedTracks,
        trackCount: updatedTracks.length,
      };

      await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(playlists));
      return true;
    } catch {
      return false;
    }
  }

  static async deletePlaylist(playlistId: string): Promise<boolean> {
    try {
      const playlists = await this.getCustomPlaylists();
      const updated = playlists.filter((p) => p.id !== playlistId);
      await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(updated));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Listening History
   */
  static async getRecentlyPlayed(): Promise<Track[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.RECENTLY_PLAYED);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static async addToRecentlyPlayed(track: Track): Promise<void> {
    try {
      const current = await this.getRecentlyPlayed();
      const filtered = current.filter((t) => t.id !== track.id);
      const updated = [track, ...filtered].slice(0, 50); // Keep last 50
      await AsyncStorage.setItem(KEYS.RECENTLY_PLAYED, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  }
}
