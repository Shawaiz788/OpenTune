/**
 * Download Context & State Management
 * Provides reactive download state, progress tracking, and offline music management
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DownloadedTrack, DownloadService } from '../services/download';
import { Track } from '../types/music';

interface DownloadContextType {
  downloadedTracks: DownloadedTrack[];
  downloadingIds: Record<string, number>;
  downloadTrack: (track: Track) => Promise<boolean>;
  removeDownload: (trackId: string) => Promise<boolean>;
  isDownloaded: (trackId: string) => boolean;
  isDownloading: (trackId: string) => boolean;
  getDownloadProgress: (trackId: string) => number;
  refreshDownloads: () => Promise<void>;
}

const DownloadContext = createContext<DownloadContextType | null>(null);

export const DownloadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [downloadedTracks, setDownloadedTracks] = useState<DownloadedTrack[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, number>>({});

  const refreshDownloads = useCallback(async () => {
    try {
      const tracks = await DownloadService.getDownloadedTracks();
      setDownloadedTracks(tracks);
    } catch (err) {
      console.warn('Failed to load downloaded tracks:', err);
    }
  }, []);

  useEffect(() => {
    refreshDownloads();
  }, [refreshDownloads]);

  const isDownloaded = useCallback(
    (trackId: string) => {
      return downloadedTracks.some((t) => t.id === trackId || t.videoId === trackId);
    },
    [downloadedTracks]
  );

  const isDownloading = useCallback(
    (trackId: string) => {
      return trackId in downloadingIds;
    },
    [downloadingIds]
  );

  const getDownloadProgress = useCallback(
    (trackId: string) => {
      return downloadingIds[trackId] ?? 0;
    },
    [downloadingIds]
  );

  const downloadTrack = useCallback(
    async (track: Track): Promise<boolean> => {
      if (!track?.id) return false;
      const trackId = track.id;

      if (isDownloaded(trackId)) {
        Alert.alert('Already Downloaded', `"${track.title}" is already in your downloads.`);
        return true;
      }

      if (trackId in downloadingIds) {
        return true;
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setDownloadingIds((prev) => ({ ...prev, [trackId]: 0.05 }));

      try {
        await DownloadService.downloadTrack(track, (progress) => {
          setDownloadingIds((prev) => ({ ...prev, [trackId]: progress }));
        });

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await refreshDownloads();
        return true;
      } catch (err: any) {
        console.warn('Download error:', err);
        Alert.alert('Download Failed', err?.message || 'Unable to download song at this time.');
        return false;
      } finally {
        setDownloadingIds((prev) => {
          const next = { ...prev };
          delete next[trackId];
          return next;
        });
      }
    },
    [isDownloaded, downloadingIds, refreshDownloads]
  );

  const removeDownload = useCallback(
    async (trackId: string): Promise<boolean> => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      try {
        const success = await DownloadService.removeDownload(trackId);
        if (success) {
          await refreshDownloads();
        }
        return success;
      } catch (err) {
        console.warn('Remove download error:', err);
        return false;
      }
    },
    [refreshDownloads]
  );

  return (
    <DownloadContext.Provider
      value={{
        downloadedTracks,
        downloadingIds,
        downloadTrack,
        removeDownload,
        isDownloaded,
        isDownloading,
        getDownloadProgress,
        refreshDownloads,
      }}
    >
      {children}
    </DownloadContext.Provider>
  );
};

export const useDownload = () => {
  const context = useContext(DownloadContext);
  if (!context) {
    throw new Error('useDownload must be used within a DownloadProvider');
  }
  return context;
};
