/**
 * Audio Streaming Resolution Service
 * Fetches playable audio stream URLs from Piped, Invidious, and direct audio streams
 */

const PIPED_INSTANCES = [
  'https://api.piped.private.coffee',
  'https://pipedapi.darkness.services',
  'https://pipedapi.r4fo.com',
  'https://api.piped.yt',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.in.projectsegfau.lt',
  'https://api.piped.projectsegfau.lt',
  'https://pipedapi.leptons.xyz',
];

const INVIDIOUS_INSTANCES = [
  'https://yt.omada.cafe',
  'https://y.com.sb',
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
];

export interface StreamInfo {
  url: string;
  bitrate?: number;
  quality?: string;
  mimeType?: string;
  source: 'piped' | 'invidious' | 'fallback';
}

export class StreamingService {
  private static dynamicPiped: string[] = PIPED_INSTANCES;
  private static dynamicInvidious: string[] = INVIDIOUS_INSTANCES;
  private static instancesFetched = 0;

  static async refreshInstances() {
    const now = Date.now();
    if (now - this.instancesFetched < 10 * 60 * 1000) return;

    try {
      const response = await fetch('https://raw.githubusercontent.com/n-ce/Uma/main/dynamic_instances.json', {
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();
      if (Array.isArray(data?.piped) && data.piped.length > 0) {
        this.dynamicPiped = [...new Set([...data.piped, ...PIPED_INSTANCES])];
      }
      if (Array.isArray(data?.invidious) && data.invidious.length > 0) {
        this.dynamicInvidious = [...new Set([...data.invidious, ...INVIDIOUS_INSTANCES])];
      }
      this.instancesFetched = now;
    } catch {
      // Use defaults
    }
  }

  /**
   * Resolve a high quality audio stream URL for a given YouTube video ID
   */
  static async getAudioStream(videoId: string): Promise<StreamInfo | null> {
    if (!videoId) return null;
    await this.refreshInstances();

    // 1. Try Piped instances
    for (const instance of this.dynamicPiped) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(`${instance}/streams/${videoId}`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) continue;
        const data = await response.json();

        if (data?.audioStreams && Array.isArray(data.audioStreams) && data.audioStreams.length > 0) {
          // Sort by bitrate descending to get best quality audio
          const sorted = [...data.audioStreams].sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
          const best = sorted[0];
          if (best?.url) {
            return {
              url: best.url,
              bitrate: best.bitrate,
              quality: best.quality,
              mimeType: best.mimeType,
              source: 'piped',
            };
          }
        }
      } catch {
        continue;
      }
    }

    // 2. Try Invidious instances
    for (const instance of this.dynamicInvidious) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(`${instance}/api/v1/videos/${videoId}`, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) continue;
        const data = await response.json();

        if (data?.adaptiveFormats && Array.isArray(data.adaptiveFormats)) {
          const audioFormats = data.adaptiveFormats.filter((f: any) =>
            f.type?.includes('audio') || f.mimeType?.includes('audio')
          );
          if (audioFormats.length > 0) {
            const sorted = [...audioFormats].sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
            const best = sorted[0];
            const streamUrl = best.url || `${instance}/latest_version?id=${videoId}&itag=${best.itag}`;
            return {
              url: streamUrl,
              bitrate: best.bitrate,
              quality: best.audioQuality,
              mimeType: best.type || best.mimeType,
              source: 'invidious',
            };
          }
        }
      } catch {
        continue;
      }
    }

    // 3. Fallback direct stream URL via invidious latest_version standard stream endpoint
    const fallbackHost = this.dynamicInvidious[0] || 'https://yt.omada.cafe';
    return {
      url: `${fallbackHost}/latest_version?id=${videoId}&itag=140`,
      source: 'fallback',
    };
  }
}
