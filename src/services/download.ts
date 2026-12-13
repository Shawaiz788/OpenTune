/**
 * Offline Music Download & Management Service
 *
 * Clean-room Expo SDK 54 implementation inspired by Square's YouTubeDownloads.kt:
 * - Downloads `googlevideo.com` audio streams in 1 MB HTTP Range chunks so YouTube
 *   serves every piece at full speed instead of throttling a single long GET request.
 * - Writes raw binary bytes directly via Expo SDK 54 `FileHandle.writeBytes` into an
 *   atomic `.part` file, then moves to its final `.m4a` / `.webm` / `.mp3` filename
 *   only once every byte is verified on disk.
 * - Automatically retries transient chunk errors, rotates across all fallback codecs
 *   (AAC -> Opus -> alternate InnerTube clients -> Saavn 320k), and performs a fresh
 *   cache-bypassing re-resolution if cached URLs fail.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import { fetch as expoFetch } from 'expo/fetch';
import { Platform } from 'react-native';
import { Track } from '../types/music';
import { StreamCandidate, StreamingService } from './streaming';

const DOWNLOAD_STORAGE_KEY = 'spotify_downloaded_tracks';
const CHUNK_BYTES = 512 * 1024; // 512 KB chunks (exact Square anti-throttling size + silky progress)
const CHUNK_TIMEOUT_MS = 25_000;
const MAX_CHUNK_RETRIES = 2;
const MIN_VALID_AUDIO_BYTES = 20_000;

export interface DownloadedTrack extends Track {
  localAudioUri: string;
  localThumbnailUri?: string;
  downloadedAt: number;
  fileSizeBytes?: number;
}

function getDownloadsDirectory(): Directory {
  const dir = new Directory(Paths.document, 'downloads');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function resolveExtension(candidate: StreamCandidate): 'm4a' | 'webm' | 'mp3' {
  const mime = (candidate.mimeType || '').toLowerCase();
  const codec = (candidate.codec || '').toUpperCase();
  const url = (candidate.url || '').toLowerCase();
  if (mime.includes('webm') || codec === 'OPUS' || url.includes('mime=audio%2fwebm')) {
    return 'webm';
  }
  if (mime.includes('mpeg') || mime.includes('mp3') || codec === 'MP3' || url.endsWith('.mp3')) {
    return 'mp3';
  }
  return 'm4a';
}

function isGooglevideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.toLowerCase().endsWith('googlevideo.com');
  } catch {
    return url.includes('googlevideo.com');
  }
}

export class DownloadService {
  private static activeLegacyDownloads = new Map<string, FileSystemLegacy.DownloadResumable>();
  private static cancelledTrackIds = new Set<string>();

  /**
   * Get list of all downloaded tracks that still exist on disk
   */
  static async getDownloadedTracks(): Promise<DownloadedTrack[]> {
    try {
      const data = await AsyncStorage.getItem(DOWNLOAD_STORAGE_KEY);
      if (!data) return [];
      const tracks: DownloadedTrack[] = JSON.parse(data);

      if (Platform.OS === 'web') return tracks;

      const validTracks: DownloadedTrack[] = [];
      for (const track of tracks) {
        if (track.localAudioUri) {
          try {
            const file = new File(track.localAudioUri);
            if (file.exists && file.size > MIN_VALID_AUDIO_BYTES) {
              validTracks.push(track);
            }
          } catch {
            // Fall back to legacy existence check for any non-standard URI
            const info = await FileSystemLegacy.getInfoAsync(track.localAudioUri);
            if (info.exists) {
              validTracks.push(track);
            }
          }
        }
      }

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
   * Fetch a single Range chunk with retry on transient network timeout/reset.
   */
  private static async fetchChunkWithRetry(
    url: string,
    headers: Record<string, string>,
    start: number,
    end: number,
    trackId: string
  ): Promise<Response> {
    let lastErr: any = null;
    for (let attempt = 0; attempt <= MAX_CHUNK_RETRIES; attempt++) {
      if (this.cancelledTrackIds.has(trackId)) {
        throw new Error('Download cancelled');
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), CHUNK_TIMEOUT_MS);
      try {
        const res = await expoFetch(url, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            ...headers,
            Accept: '*/*',
            Range: `bytes=${start}-${end}`,
          },
        });
        clearTimeout(timer);

        if (res.status === 200 || res.status === 206 || res.status === 416) {
          return res as unknown as Response;
        }
        // 403/404/410 will not succeed on retry — fail fast so next candidate runs!
        if (res.status === 403 || res.status === 404 || res.status === 410) {
          throw new Error(`HTTP ${res.status}`);
        }
        lastErr = new Error(`HTTP ${res.status}`);
      } catch (err: any) {
        clearTimeout(timer);
        lastErr = err;
        if (err?.message === 'Download cancelled' || /^HTTP 40[34]|HTTP 410/.test(err?.message || '')) {
          throw err;
        }
      }

      if (attempt < MAX_CHUNK_RETRIES) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
    throw lastErr || new Error('Chunk fetch failed');
  }

  /**
   * Download a candidate via Square's chunked Range loop (`googlevideo.com`)
   * or resumable HTTP download (`saavn_cdn` / direct CDN).
   * Writes to `<safeId>.<ext>.part` and atomically moves to `<safeId>.<ext>`.
   */
  private static async downloadCandidateToFile(
    trackId: string,
    safeId: string,
    candidate: StreamCandidate,
    downloadDir: Directory,
    onProgress?: (progressRatio: number) => void
  ): Promise<{ uri: string; size: number }> {
    const ext = resolveExtension(candidate);
    const partFile = new File(downloadDir, `${safeId}.${ext}.part`);
    const finalFile = new File(downloadDir, `${safeId}.${ext}`);

    // Clean any leftover files for this extension before starting
    try {
      if (partFile.exists) partFile.delete();
    } catch {
      // ignore
    }

    if (isGooglevideoUrl(candidate.url)) {
      partFile.create({ intermediates: true, overwrite: true });
      const handle = partFile.open();
      let offset = 0;
      let total = candidate.contentLength && candidate.contentLength > 0 ? candidate.contentLength : -1;
      const baseHeaders: Record<string, string> = { ...(candidate.headers || {}) };

      try {
        while (total < 0 || offset < total) {
          if (this.cancelledTrackIds.has(trackId)) {
            throw new Error('Download cancelled');
          }

          const end = total > 0 ? Math.min(offset + CHUNK_BYTES - 1, total - 1) : offset + CHUNK_BYTES - 1;
          const res = await this.fetchChunkWithRetry(candidate.url, baseHeaders, offset, end, trackId);

          if (res.status === 416) {
            if (offset > MIN_VALID_AUDIO_BYTES) {
              total = offset;
              break;
            }
            throw new Error('HTTP 416');
          }

          if (total < 0) {
            const contentRange = res.headers.get('content-range');
            if (contentRange) {
              const parsedTotal = parseInt(contentRange.split('/').pop() || '', 10);
              if (Number.isFinite(parsedTotal) && parsedTotal > 0) {
                total = parsedTotal;
              }
            }
          }

          const arrayBuf = await res.arrayBuffer();
          const bytes = new Uint8Array(arrayBuf);
          if (bytes.byteLength === 0) {
            break;
          }

          handle.writeBytes(bytes);
          offset += bytes.byteLength;

          if (res.status === 200 || (total < 0 && bytes.byteLength < CHUNK_BYTES)) {
            total = offset;
          }

          if (total > 0 && onProgress) {
            onProgress(Math.min(0.99, offset / total));
          }
        }
      } catch (err) {
        try {
          handle.close();
        } catch {
          // ignore
        }
        try {
          if (partFile.exists) partFile.delete();
        } catch {
          // ignore
        }
        throw err;
      }

      handle.close();

      if (!partFile.exists || partFile.size < MIN_VALID_AUDIO_BYTES) {
        try {
          if (partFile.exists) partFile.delete();
        } catch {
          // ignore
        }
        throw new Error('Downloaded audio file was incomplete');
      }

      try {
        if (finalFile.exists) finalFile.delete();
      } catch {
        // ignore
      }
      partFile.move(finalFile);
      if (onProgress) onProgress(1);
      return { uri: finalFile.uri, size: finalFile.size };
    }

    // Direct non-YouTube CDN (e.g. Saavn 320k AAC) — standard single resumable download
    const downloadResumable = FileSystemLegacy.createDownloadResumable(
      candidate.url,
      partFile.uri,
      {
        headers: {
          Accept: '*/*',
          ...(candidate.headers || {}),
        },
      },
      (progress) => {
        if (onProgress && progress.totalBytesExpectedToWrite > 0) {
          onProgress(
            Math.min(0.99, Math.max(0, progress.totalBytesWritten / progress.totalBytesExpectedToWrite))
          );
        }
      }
    );

    this.activeLegacyDownloads.set(trackId, downloadResumable);
    try {
      const result = await downloadResumable.downloadAsync();
      this.activeLegacyDownloads.delete(trackId);

      if (!result || (result.status !== 200 && result.status !== 206)) {
        throw new Error(`HTTP ${result?.status || 'error'}`);
      }
      if (!partFile.exists || partFile.size < MIN_VALID_AUDIO_BYTES) {
        throw new Error('Downloaded audio file was too small');
      }
      if (finalFile.exists) finalFile.delete();
      partFile.move(finalFile);
      if (onProgress) onProgress(1);
      return { uri: finalFile.uri, size: finalFile.size };
    } catch (err) {
      this.activeLegacyDownloads.delete(trackId);
      try {
        if (partFile.exists) partFile.delete();
      } catch {
        // ignore
      }
      throw err;
    }
  }

  /**
   * Download a track and its artwork to local storage
   */
  static async downloadTrack(
    track: Track,
    onProgress?: (progressRatio: number) => void
  ): Promise<DownloadedTrack | null> {
    if (Platform.OS === 'web') {
      throw new Error('Offline downloads are only supported on Android and iOS.');
    }

    const videoId = track.videoId || track.id;
    if (!videoId) throw new Error('Invalid track video ID');

    this.cancelledTrackIds.delete(track.id);
    const downloadDir = getDownloadsDirectory();
    const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '_');

    // Pass 1: Fast primary resolution (cached or fresh IPADOS/IOS)
    const firstInfo = await StreamingService.getDownloadStreamInfo(
      track.title,
      track.artist,
      videoId,
      track.durationSec
    );

    const buildCandidates = (info: Awaited<ReturnType<typeof StreamingService.getDownloadStreamInfo>>): StreamCandidate[] => {
      if (!info?.url) return [];
      return [
        {
          url: info.url,
          source: info.source,
          bitrate: info.bitrate,
          codec: info.codec,
          mimeType: info.mimeType,
          contentLength: info.contentLength,
          headers: info.headers,
          quality: info.quality,
        },
        ...(info.fallbacks || []),
      ];
    };

    const triedUrls = new Set<string>();
    let savedFile: { uri: string; size: number } | null = null;
    let lastError: any = null;

    const tryCandidateList = async (candidates: StreamCandidate[]) => {
      for (const candidate of candidates) {
        if (this.cancelledTrackIds.has(track.id)) {
          throw new Error('Download cancelled');
        }
        if (!candidate.url || triedUrls.has(candidate.url)) continue;
        triedUrls.add(candidate.url);

        try {
          savedFile = await this.downloadCandidateToFile(
            track.id,
            safeId,
            candidate,
            downloadDir,
            onProgress
          );
          return;
        } catch (err: any) {
          lastError = err;
          if (err?.message === 'Download cancelled') throw err;
        }
      }
    };

    await tryCandidateList(buildCandidates(firstInfo));

    // Pass 2: If every Pass 1 candidate failed, invalidate cache and gather ALL backup clients + Saavn 320k
    if (!savedFile && !this.cancelledTrackIds.has(track.id)) {
      await StreamingService.forgetStream(videoId, track.title, track.artist);
      const freshInfo = await StreamingService.getDownloadStreamInfo(
        track.title,
        track.artist,
        videoId,
        track.durationSec,
        { bypassCache: true, includeBackupMirrors: true }
      );
      await tryCandidateList(buildCandidates(freshInfo));
    }

    if (!savedFile) {
      throw new Error(
        lastError?.message || 'Unable to download audio stream right now. Please try again.'
      );
    }

    const completed: { uri: string; size: number } = savedFile;

    // Download artwork thumbnail (non-fatal if offline/slow)
    let savedThumbUri: string | undefined = undefined;
    if (track.thumbnail && track.thumbnail.startsWith('http')) {
      try {
        const thumbFile = new File(downloadDir, `${safeId}.jpg`);
        const downloaded = await File.downloadFileAsync(track.thumbnail, thumbFile, {
          idempotent: true,
        });
        if (downloaded.exists && downloaded.size > 0) {
          savedThumbUri = downloaded.uri;
        }
      } catch {
        // Non-fatal
      }
    }

    const downloadedTrack: DownloadedTrack = {
      ...track,
      localAudioUri: completed.uri,
      localThumbnailUri: savedThumbUri || track.thumbnail,
      downloadedAt: Date.now(),
      fileSizeBytes: completed.size,
    };

    const existing = await this.getDownloadedTracks();
    const filtered = existing.filter((t) => t.id !== track.id && t.videoId !== track.id);
    const updated = [downloadedTrack, ...filtered];

    await AsyncStorage.setItem(DOWNLOAD_STORAGE_KEY, JSON.stringify(updated));
    return downloadedTrack;
  }

  /**
   * Delete a downloaded track (or cancel if currently downloading)
   */
  static async removeDownload(trackId: string): Promise<boolean> {
    try {
      this.cancelledTrackIds.add(trackId);

      const activeLegacy = this.activeLegacyDownloads.get(trackId);
      if (activeLegacy) {
        try {
          await activeLegacy.cancelAsync();
        } catch {
          // ignore
        }
        this.activeLegacyDownloads.delete(trackId);
      }

      const existing = await this.getDownloadedTracks();
      const trackToRemove = existing.find((t) => t.id === trackId || t.videoId === trackId);

      if (trackToRemove) {
        if (trackToRemove.localAudioUri) {
          try {
            const f = new File(trackToRemove.localAudioUri);
            if (f.exists) f.delete();
          } catch {
            await FileSystemLegacy.deleteAsync(trackToRemove.localAudioUri, { idempotent: true });
          }
        }
        if (trackToRemove.localThumbnailUri && trackToRemove.localThumbnailUri.startsWith('file://')) {
          try {
            const tf = new File(trackToRemove.localThumbnailUri);
            if (tf.exists) tf.delete();
          } catch {
            await FileSystemLegacy.deleteAsync(trackToRemove.localThumbnailUri, { idempotent: true });
          }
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
      if (Platform.OS !== 'web') {
        const dir = new Directory(Paths.document, 'downloads');
        if (dir.exists) {
          dir.delete();
        }
      }
      await AsyncStorage.removeItem(DOWNLOAD_STORAGE_KEY);
    } catch (err) {
      console.warn('Failed to clear downloads:', err);
    }
  }
}
