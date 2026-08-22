/**
 * Audio Streaming Resolution Service
 * Resolves high-fidelity 320kbps direct audio streams for 100% native expo-audio (ExoPlayer/AVPlayer) playback
 */

const SAAVN_ENDPOINTS = [
  'https://saavn-api-zeta.vercel.app/api/search/songs?query=',
];

export interface StreamInfo {
  url: string;
  bitrate?: number;
  quality?: string;
  mimeType?: string;
  source: string;
}

export interface StreamCandidate {
  url: string;
  source: string;
  mimeType?: string;
}

export class StreamingService {
  /**
   * Resolve a high quality native audio stream URL for a given track (using title + artist or ID)
   */
  static async getAudioStream(title?: string, artist?: string, videoId?: string): Promise<StreamInfo | null> {
    const query = [title, artist].filter(Boolean).join(' ').trim() || videoId || '';
    if (!query) return null;

    for (const ep of SAAVN_ENDPOINTS) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);

        const res = await fetch(`${ep}${encodeURIComponent(query)}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        clearTimeout(timeout);

        if (res.ok) {
          const json = await res.json();
          const results = json.data?.results || json.results || json.data;
          if (Array.isArray(results) && results.length > 0) {
            const song = results[0];
            // Get highest quality download/stream URL (320kbps)
            const downloadUrls = song.downloadUrl;
            let audioUrl: string | undefined = undefined;

            if (Array.isArray(downloadUrls) && downloadUrls.length > 0) {
              audioUrl = downloadUrls[downloadUrls.length - 1]?.url || downloadUrls[0]?.url;
            } else if (typeof song.media_url === 'string') {
              audioUrl = song.media_url;
            }

            if (audioUrl && (audioUrl.startsWith('http://') || audioUrl.startsWith('https://'))) {
              return {
                url: audioUrl,
                bitrate: 320000,
                quality: 'high',
                mimeType: 'audio/mp4',
                source: 'saavn_cdn',
              };
            }
          }
        }
      } catch {
        continue;
      }
    }

    // Fallback if search by title+artist fails: try Invidious proxy mirror
    if (videoId) {
      return {
        url: `https://invidious.f5.si/latest_version?id=${videoId}&itag=140&local=true`,
        bitrate: 128000,
        quality: 'medium',
        mimeType: 'audio/mp4',
        source: 'invidious_proxy',
      };
    }

    return null;
  }

  /**
   * Get candidate download stream URLs for offline saving
   */
  static async getDownloadStream(title?: string, artist?: string, videoId?: string): Promise<string | null> {
    const streamInfo = await this.getAudioStream(title, artist, videoId);
    return streamInfo?.url || null;
  }
}
