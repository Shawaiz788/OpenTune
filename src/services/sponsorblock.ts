/**
 * SponsorBlock Music Off-Topic Segment Skipper
 *
 * Clean-room TypeScript implementation inspired by Square's SponsorBlock integration
 * (https://github.com/Lelonio/Square). Fetches `music_offtopic` segments (intros,
 * outros, skits) so music videos play seamlessly like studio audio tracks.
 */

export interface SkipSegment {
  startSec: number;
  endSec: number;
  category: string;
}

const segmentCache = new Map<string, SkipSegment[]>();
const MAX_CACHE = 80;
const MIN_SEGMENT_DURATION_SEC = 1.0;

export class SponsorBlockService {
  static async getSkipSegments(videoId?: string): Promise<SkipSegment[]> {
    if (!videoId || videoId.length < 6) return [];

    if (segmentCache.has(videoId)) {
      return segmentCache.get(videoId) || [];
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const url = `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(
        videoId
      )}&categories=${encodeURIComponent('["music_offtopic"]')}`;

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);

      if (!res.ok) {
        this.saveCache(videoId, []);
        return [];
      }

      const data = await res.json();
      if (!Array.isArray(data)) {
        this.saveCache(videoId, []);
        return [];
      }

      const segments: SkipSegment[] = data
        .map((item: any) => {
          const seg = item?.segment;
          if (!Array.isArray(seg) || seg.length < 2) return null;
          const startSec = Number(seg[0]);
          const endSec = Number(seg[1]);
          if (
            !Number.isFinite(startSec) ||
            !Number.isFinite(endSec) ||
            endSec - startSec < MIN_SEGMENT_DURATION_SEC
          ) {
            return null;
          }
          return {
            startSec,
            endSec,
            category: item.category || 'music_offtopic',
          };
        })
        .filter((s): s is SkipSegment => s !== null)
        .sort((a, b) => a.startSec - b.startSec);

      this.saveCache(videoId, segments);
      return segments;
    } catch {
      return [];
    }
  }

  private static saveCache(videoId: string, segments: SkipSegment[]) {
    if (segmentCache.size >= MAX_CACHE) {
      const oldest = segmentCache.keys().next().value;
      if (oldest) segmentCache.delete(oldest);
    }
    segmentCache.set(videoId, segments);
  }
}
