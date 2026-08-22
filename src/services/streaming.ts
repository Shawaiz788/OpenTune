/**
 * Audio Streaming Resolution Service
 * Fetches playable audio stream URLs from Piped, Invidious, and direct audio streams
 */

const INVIDIOUS_INSTANCES = [
  'https://yt.omada.cafe',
  'https://invidious.nerdvpn.de',
  'https://invidious.drgns.space',
  'https://iv.ggtyler.dev',
  'https://invidious.jing.rocks',
  'https://invidious.projectsegfau.lt',
  'https://invidious.flokinet.to',
  'https://invidious.private.coffee',
  'https://invidious.lunar.icu',
];

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
  'https://pipedapi.tokhmi.xyz',
  'https://pipedapi.moomoo.me',
  'https://pipedapi.syncpundit.io',
  'https://pipedapi.r4fo.com',
];

export interface StreamInfo {
  url: string;
  bitrate?: number;
  quality?: string;
  mimeType?: string;
  source: 'piped' | 'invidious' | 'fallback' | 'invidious_proxy';
}

export interface StreamCandidate {
  url: string;
  source: string;
  itag?: number;
  mimeType?: string;
}

export class StreamingService {
  private static dynamicInvidious: string[] = INVIDIOUS_INSTANCES;
  private static dynamicPiped: string[] = PIPED_INSTANCES;
  private static instancesFetched = 0;

  static async refreshInstances() {
    const now = Date.now();
    if (now - this.instancesFetched < 15 * 60 * 1000) return;

    try {
      const response = await fetch('https://api.invidious.io/instances.json?sort_by=health', {
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          const httpsHosts = data
            .filter((item: any) => item[1]?.type === 'https')
            .map((item: any) => `https://${item[0]}`);
          if (httpsHosts.length > 0) {
            this.dynamicInvidious = [...new Set([...httpsHosts, ...INVIDIOUS_INSTANCES])];
          }
        }
      }
      this.instancesFetched = now;
    } catch {
      // Use defaults
    }
  }

  /**
   * Get an ordered list of candidate audio download stream URLs with fallback mirrors.
   * Using local=true proxies the stream through the instance, eliminating 403 Forbidden IP locks.
   */
  static getAudioCandidates(videoId: string): StreamCandidate[] {
    const candidates: StreamCandidate[] = [];
    const instances = this.dynamicInvidious;

    for (const host of instances) {
      // Itag 140 = M4A 128kbps AAC audio (Best iOS / Android native playback compatibility)
      candidates.push({
        url: `${host}/latest_version?id=${videoId}&itag=140&local=true`,
        source: 'invidious_proxy_140',
        itag: 140,
        mimeType: 'audio/mp4',
      });
      // Itag 251 = Opus / WebM audio
      candidates.push({
        url: `${host}/latest_version?id=${videoId}&itag=251&local=true`,
        source: 'invidious_proxy_251',
        itag: 251,
        mimeType: 'audio/webm',
      });
      // Itag 18 = MP4 360p audio stream fallback
      candidates.push({
        url: `${host}/latest_version?id=${videoId}&itag=18&local=true`,
        source: 'invidious_proxy_18',
        itag: 18,
        mimeType: 'audio/mp4',
      });
    }

    return candidates;
  }

  /**
   * Resolve a high quality audio stream URL for a given YouTube video ID
   */
  static async getAudioStream(videoId: string): Promise<StreamInfo | null> {
    if (!videoId) return null;
    await this.refreshInstances();

    // 1. Try Invidious proxy stream directly (fastest and immune to IP lock 403s)
    for (const instance of this.dynamicInvidious.slice(0, 4)) {
      try {
        const streamUrl = `${instance}/latest_version?id=${videoId}&itag=140&local=true`;
        return {
          url: streamUrl,
          bitrate: 128000,
          quality: 'medium',
          mimeType: 'audio/mp4',
          source: 'invidious_proxy',
        };
      } catch {
        continue;
      }
    }

    // 2. Try Invidious API videos endpoint
    for (const instance of this.dynamicInvidious.slice(0, 4)) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);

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
            const streamUrl = `${instance}/latest_version?id=${videoId}&itag=${best.itag || 140}&local=true`;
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

    // 3. Fallback direct stream URL via invidious latest_version with local proxy
    const fallbackHost = this.dynamicInvidious[0] || 'https://yt.omada.cafe';
    return {
      url: `${fallbackHost}/latest_version?id=${videoId}&itag=140&local=true`,
      source: 'fallback',
    };
  }
}
