/**
 * Offline Music Download & Management Service
 * Downloads audio streams to local filesystem using expo-file-system
 */
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Track } from '../types/music';
import { StreamingService } from './streaming';

const DOWNLOAD_STORAGE_KEY = 'spotify_downloaded_tracks';
const DOWNLOAD_DIR = `${FileSystem.documentDirectory}downloads/`;

export interface DownloadedTrack extends Track {
  localAudioUri: string;
  localThumbnailUri?: string;
  downloadedAt: number;
  fileSizeBytes?: number;
}

export class DownloadService {
  private static activeDownloads: Map<string, FileSystem.DownloadResumable> = new Map();

  /**
   * Ensure the download directory exists on disk
   */
  private static async ensureDirectory(): Promise<void> {
    const dirInfo = await FileSystem.getInfoAsync(DOWNLOAD_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(DOWNLOAD_DIR, { intermediates: true });
    }
  }

  /**
   * Get list of all downloaded tracks
   */
  static async getDownloadedTracks(): Promise<DownloadedTrack[]> {
    try {
      const data = await AsyncStorage.getItem(DOWNLOAD_STORAGE_KEY);
      if (!data) return [];
      const tracks: DownloadedTrack[] = JSON.parse(data);

      // Verify that local files actually exist on disk
      const validTracks: DownloadedTrack[] = [];
      for (const track of tracks) {
        if (track.localAudioUri) {
          const fileInfo = await FileSystem.getInfoAsync(track.localAudioUri);
          if (fileInfo.exists) {
            validTracks.push(track);
          }
        }
      }

      // If any corrupted/missing files were filtered, sync storage
      if (validTracks.length !== tracks.length) {
        await AsyncStorage.setItem(DOWNLOAD_STORAGE_KEY, JSON.stringify(validTracks));
      }

      return validTracks;
    } catch (err) {
      console.warn('Failed to get downloaded tracks:', err);
      return [];
    }
  }

  /**
   * Check if a specific track is downloaded
   */
  static async isTrackDownloaded(trackId: string): Promise<boolean> {
    try {
      const tracks = await this.getDownloadedTracks();
      return tracks.some((t) => t.id === trackId || t.videoId === trackId);
    } catch {
      return false;
    }
  }

  /**
   * Get the local audio URI for a downloaded track
   */
  static async getLocalAudioUri(trackId: string): Promise<string | null> {
    try {
      const tracks = await this.getDownloadedTracks();
      const match = tracks.find((t) => t.id === trackId || t.videoId === trackId);
      return match ? match.localAudioUri : null;
    } catch {
      return null;
    }
  }

  /**
   * Download a track and its artwork to local storage
   */
  static async downloadTrack(
    track: Track,
    onProgress?: (progressRatio: number) => void
  ): Promise<DownloadedTrack | null> {
    const videoId = track.videoId || track.id;
    if (!videoId) throw new Error('Invalid track video ID');

    await this.ensureDirectory();

    const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const localAudioUri = `${DOWNLOAD_DIR}${safeId}.mp3`;
    const localThumbnailUri = `${DOWNLOAD_DIR}${safeId}.jpg`;

    // 1. Resolve list of audio stream candidates
    const candidates = StreamingService.getAudioCandidates(videoId);
    if (!candidates || candidates.length === 0) {
      throw new Error('Unable to resolve audio streams for download');
    }

    let downloadSuccess = false;
    let lastError: any = null;

    // 2. Try candidate download mirrors until a valid audio file is retrieved
    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      try {
        // Clean up any stale partial files before download attempt
        try {
          await FileSystem.deleteAsync(localAudioUri, { idempotent: true });
        } catch {
          // Ignore
        }

        const downloadResumable = FileSystem.createDownloadResumable(
          candidate.url,
          localAudioUri,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              Accept: '*/*',
            },
          },
          (downloadProgress) => {
            if (onProgress && downloadProgress.totalBytesExpectedToWrite > 0) {
              const ratio =
                downloadProgress.totalBytesWritten /
                downloadProgress.totalBytesExpectedToWrite;
              onProgress(Math.min(1, Math.max(0, ratio)));
            }
          }
        );

        this.activeDownloads.set(track.id, downloadResumable);
        const downloadResult = await downloadResumable.downloadAsync();
        this.activeDownloads.delete(track.id);

        if (downloadResult && (downloadResult.status === 200 || downloadResult.status === 206)) {
          const fileInfo = await FileSystem.getInfoAsync(localAudioUri);
          // Verify file exists and has legitimate audio size (> 20KB to avoid error pages)
          if (fileInfo.exists && (fileInfo as any).size > 20000) {
            downloadSuccess = true;
            if (onProgress) onProgress(1);
            break;
          }
        }
      } catch (err: any) {
        lastError = err;
        this.activeDownloads.delete(track.id);
        try {
          await FileSystem.deleteAsync(localAudioUri, { idempotent: true });
        } catch {
          // Ignore
        }
      }
    }

    if (!downloadSuccess) {
      // Clean up partially downloaded file
      try {
        await FileSystem.deleteAsync(localAudioUri, { idempotent: true });
      } catch {
        // Ignore cleanup errors
      }
      throw new Error(
        lastError?.message || 'Download failed: audio stream unavailable from mirrors.'
      );
    }

    // 3. Download thumbnail if present
    let savedThumbUri: string | undefined = undefined;
    if (track.thumbnail) {
      try {
        const thumbResult = await FileSystem.downloadAsync(track.thumbnail, localThumbnailUri);
        if (thumbResult.status === 200) {
          savedThumbUri = thumbResult.uri;
        }
      } catch {
        // Thumbnail download failure is non-fatal
      }
    }

    // 4. Save metadata to AsyncStorage
    const fileInfo = await FileSystem.getInfoAsync(localAudioUri);
    const downloadedTrack: DownloadedTrack = {
      ...track,
      localAudioUri,
      localThumbnailUri: savedThumbUri || track.thumbnail,
      downloadedAt: Date.now(),
      fileSizeBytes: fileInfo.exists ? (fileInfo as any).size : undefined,
    };

    const existing = await this.getDownloadedTracks();
    const filtered = existing.filter((t) => t.id !== track.id && t.videoId !== track.id);
    const updated = [downloadedTrack, ...filtered];

    await AsyncStorage.setItem(DOWNLOAD_STORAGE_KEY, JSON.stringify(updated));
    return downloadedTrack;
  }

  /**
   * Delete a downloaded track from device storage
   */
  static async removeDownload(trackId: string): Promise<boolean> {
    try {
      // Cancel active download if running
      const active = this.activeDownloads.get(trackId);
      if (active) {
        try {
          await active.cancelAsync();
        } catch {
          // Ignore
        }
        this.activeDownloads.delete(trackId);
      }

      const existing = await this.getDownloadedTracks();
      const trackToRemove = existing.find((t) => t.id === trackId || t.videoId === trackId);

      if (trackToRemove) {
        if (trackToRemove.localAudioUri) {
          await FileSystem.deleteAsync(trackToRemove.localAudioUri, { idempotent: true });
        }
        if (trackToRemove.localThumbnailUri && trackToRemove.localThumbnailUri.startsWith('file://')) {
          await FileSystem.deleteAsync(trackToRemove.localThumbnailUri, { idempotent: true });
        }
      }

      const updated = existing.filter((t) => t.id !== trackId && t.videoId !== trackId);
      await AsyncStorage.setItem(DOWNLOAD_STORAGE_KEY, JSON.stringify(updated));
      return true;
    } catch (err) {
      console.warn('Failed to remove download:', err);
      return false;
    }
  }

  /**
   * Delete all downloads
   */
  static async clearAllDownloads(): Promise<void> {
    try {
      await FileSystem.deleteAsync(DOWNLOAD_DIR, { idempotent: true });
      await AsyncStorage.removeItem(DOWNLOAD_STORAGE_KEY);
    } catch (err) {
      console.warn('Failed to clear downloads:', err);
    }
  }
}
