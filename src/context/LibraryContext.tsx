/**
 * Library Context for Liked Songs, Custom & Imported Playlists, and History
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as Haptics from 'expo-haptics';
import { Track, Playlist } from '../types/music';
import { StorageService } from '../services/storage';

interface LibraryContextType {
  likedTracks: Track[];
  customPlaylists: Playlist[];
  recentlyPlayed: Track[];
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => Promise<boolean>;
  createPlaylist: (
    title: string,
    description?: string,
    initialTracks?: Track[],
    thumbnail?: string
  ) => Promise<Playlist>;
  renamePlaylist: (playlistId: string, newTitle: string) => Promise<boolean>;
  addTrackToPlaylist: (playlistId: string, track: Track) => Promise<boolean>;
  addTracksToPlaylist: (playlistId: string, tracks: Track[]) => Promise<boolean>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<boolean>;
  deletePlaylist: (playlistId: string) => Promise<boolean>;
  refreshLibrary: () => Promise<void>;
}

const LibraryContext = createContext<LibraryContextType | null>(null);

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [customPlaylists, setCustomPlaylists] = useState<Playlist[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [liked, playlists, recent] = await Promise.all([
        StorageService.getLikedTracks(),
        StorageService.getCustomPlaylists(),
        StorageService.getRecentlyPlayed(),
      ]);
      setLikedTracks(liked);
      setCustomPlaylists(playlists);
      setRecentlyPlayed(recent);
    } catch (err) {
      console.warn('Failed to load library data:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isLiked = useCallback(
    (trackId: string) => {
      return likedTracks.some((t) => t.id === trackId || t.videoId === trackId);
    },
    [likedTracks]
  );

  const toggleLike = useCallback(async (track: Track) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const isNowLiked = await StorageService.toggleLikeTrack(track);
    if (isNowLiked) {
      setLikedTracks((prev) => [track, ...prev.filter((t) => t.id !== track.id)]);
    } else {
      setLikedTracks((prev) => prev.filter((t) => t.id !== track.id && t.videoId !== track.id));
    }
    return isNowLiked;
  }, []);

  const createPlaylist = useCallback(
    async (
      title: string,
      description?: string,
      initialTracks: Track[] = [],
      thumbnail?: string
    ) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const newPlaylist = await StorageService.createPlaylist(
        title,
        description,
        initialTracks,
        thumbnail
      );
      setCustomPlaylists((prev) => [newPlaylist, ...prev]);
      return newPlaylist;
    },
    []
  );

  const renamePlaylist = useCallback(
    async (playlistId: string, newTitle: string) => {
      const success = await StorageService.renamePlaylist(playlistId, newTitle);
      if (success) await loadData();
      return success;
    },
    [loadData]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, track: Track) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const success = await StorageService.addTrackToPlaylist(playlistId, track);
      if (success) await loadData();
      return success;
    },
    [loadData]
  );

  const addTracksToPlaylist = useCallback(
    async (playlistId: string, tracks: Track[]) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const success = await StorageService.addTracksToPlaylist(playlistId, tracks);
      if (success) await loadData();
      return success;
    },
    [loadData]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const success = await StorageService.removeTrackFromPlaylist(playlistId, trackId);
      if (success) await loadData();
      return success;
    },
    [loadData]
  );

  const deletePlaylist = useCallback(async (playlistId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const success = await StorageService.deletePlaylist(playlistId);
    if (success) {
      setCustomPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    }
    return success;
  }, []);

  return (
    <LibraryContext.Provider
      value={{
        likedTracks,
        customPlaylists,
        recentlyPlayed,
        isLiked,
        toggleLike,
        createPlaylist,
        renamePlaylist,
        addTrackToPlaylist,
        addTracksToPlaylist,
        removeTrackFromPlaylist,
        deletePlaylist,
        refreshLibrary: loadData,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
};

export const useLibrary = () => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};
