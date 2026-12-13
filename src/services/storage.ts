/**
 * Local Storage Service for Library, Liked Songs, Custom Playlists, and Listening History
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
      const updated = exists
        ? current.filter((t) => t.id !== track.id)
        : [track, ...current];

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

  static async getCustomPlaylists(): Promise<Playlist[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.CUSTOM_PLAYLISTS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static async createPlaylist(
    title: string,
    description?: string,
    initialTracks: Track[] = [],
    thumbnail?: string
  ): Promise<Playlist> {
    const playlists = await this.getCustomPlaylists();
    const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newPlaylist: Playlist = {
      id,
      playlistId: id,
      title,
      description: description || 'Custom playlist created by you',
      author: 'You',
      thumbnail: thumbnail || initialTracks[0]?.highResThumbnail || initialTracks[0]?.thumbnail,
      trackCount: initialTracks.length,
      tracks: initialTracks,
      isCustom: true,
      createdAt: Date.now(),
    };

    const updated = [newPlaylist, ...playlists];
    await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(updated));
    return newPlaylist;
  }

  static async renamePlaylist(playlistId: string, newTitle: string): Promise<boolean> {
    try {
      const playlists = await this.getCustomPlaylists();
      const index = playlists.findIndex((p) => p.id === playlistId || p.playlistId === playlistId);
      if (index === -1) return false;
      playlists[index] = { ...playlists[index], title: newTitle.trim() };
      await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(playlists));
      return true;
    } catch {
      return false;
    }
  }

  static async addTrackToPlaylist(playlistId: string, track: Track): Promise<boolean> {
    return this.addTracksToPlaylist(playlistId, [track]);
  }

  static async addTracksToPlaylist(playlistId: string, newTracks: Track[]): Promise<boolean> {
    try {
      const playlists = await this.getCustomPlaylists();
      const index = playlists.findIndex((p) => p.id === playlistId || p.playlistId === playlistId);
      if (index === -1) return false;

      const p = playlists[index];
      const existing = p.tracks || [];
      const seen = new Set(existing.map((t) => t.id));
      const toAdd = newTracks.filter((t) => {
        if (!t?.id || seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
      });

      const updatedTracks = [...existing, ...toAdd];
      playlists[index] = {
        ...p,
        tracks: updatedTracks,
        trackCount: updatedTracks.length,
        thumbnail: p.thumbnail || updatedTracks[0]?.highResThumbnail || updatedTracks[0]?.thumbnail,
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
      const index = playlists.findIndex((p) => p.id === playlistId || p.playlistId === playlistId);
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
      const updated = playlists.filter((p) => p.id !== playlistId && p.playlistId !== playlistId);
      await AsyncStorage.setItem(KEYS.CUSTOM_PLAYLISTS, JSON.stringify(updated));
      return true;
    } catch {
      return false;
    }
  }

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
      const updated = [track, ...filtered].slice(0, 50);
      await AsyncStorage.setItem(KEYS.RECENTLY_PLAYED, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  }
}
