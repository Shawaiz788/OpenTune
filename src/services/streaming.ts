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

const UNWANTED_TAGS = [
  'remix', 'mashup', 'acoustic', 'sped up', 'speed up', 'slowed',
  'reverb', 'lofi', 'lo-fi', 'instrumental', 'karaoke', 'tribute',
  'cover', 'medley', 'female version', 'male version', 'club mix', 'dj mix',
];

const GENERIC_EXTRA_WORDS = new Set([
  'from', 'the', 'soundtrack', 'motion', 'picture', 'original',
  'theme', 'title', 'track', 'ost', 'album', 'single', 'full', 'song', 'audio', 'hindi',
]);

function normalizeString(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(feat|ft|with|prod|official|video|audio|lyrics|lyric|version)\b/gi, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsUnwantedTags(targetTitle: string, candidateTitle: string): boolean {
  const normTarget = targetTitle.toLowerCase();
  const normCandidate = candidateTitle.toLowerCase();

  for (const tag of UNWANTED_TAGS) {
    if (normCandidate.includes(tag) && !normTarget.includes(tag)) {
      return true;
    }
  }

  // Detect "Song1 x Song2" or "Song1 X Song2" mashups
  if (/\s+[xX]\s+/.test(candidateTitle) && !/\s+[xX]\s+/.test(targetTitle)) {
    return true;
  }
  if (/\s+vs\.?\s+/i.test(candidateTitle) && !/\s+vs\.?\s+/i.test(targetTitle)) {
    return true;
  }

  return false;
}

function matchTitle(targetTitle: string, candidateTitle: string): boolean {
  const t1 = normalizeString(targetTitle);
  const t2 = normalizeString(candidateTitle);

  if (t1 === t2) return true;

  const words1 = t1.split(' ').filter((w) => w.length > 1);
  const words2 = t2.split(' ').filter((w) => w.length > 1);
  if (words1.length === 0 || words2.length === 0) return false;

  // Check all words in target title exist in candidate title
  const allTargetWordsPresent = words1.every((w) => words2.includes(w));
  if (!allTargetWordsPresent) return false;

  // Check if candidate has extra words that are NOT in target and NOT generic
  const extraWords = words2.filter((w) => !words1.includes(w) && !GENERIC_EXTRA_WORDS.has(w));
  if (extraWords.length > 0) {
    return false;
  }

  return true;
}

function matchArtist(targetArtist: string, candidateArtists: string): boolean {
  if (!targetArtist) return true;
  const normTarget = normalizeString(targetArtist);
  const targetWords = normTarget.split(' ').filter((w) => w.length > 2);
  if (targetWords.length === 0) return true;

  const normCandidate = normalizeString(candidateArtists);
  return targetWords.some((word) => normCandidate.includes(word));
}

function matchDuration(targetDurationSec?: number, candidateDurationSec?: number): boolean {
  if (!targetDurationSec || !candidateDurationSec) return true;
  const diff = Math.abs(targetDurationSec - candidateDurationSec);
  const tolerance = Math.max(15, targetDurationSec * 0.15); // 15s or 15% tolerance
  return diff <= tolerance;
}

export class StreamingService {
  /**
   * Resolve a strictly verified high quality native audio stream URL for a given track.
   * Ensures the song played matches the actual requested track (preventing mashups/remixes).
   */
  static async getAudioStream(
    title?: string,
    artist?: string,
    videoId?: string,
    durationSec?: number
  ): Promise<StreamInfo | null> {
    const cleanTitle = (title || '').replace(/\s*\([^)]*\)/g, '').trim() || title || '';
    const cleanArtist = (artist || '').split(/[,&/]/)[0].trim();
    const query = [cleanTitle, cleanArtist].filter(Boolean).join(' ').trim() || title || videoId || '';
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
            // Find strictly matching song candidate
            let matchedSong: any = null;

            for (const song of results) {
              const candidateName = song.name || '';
              const primary = (song.artists?.primary || []).map((a: any) => a.name).join(' ');
              const all = (song.artists?.all || []).map((a: any) => a.name).join(' ');
              const candidateArtists = [primary, all, song.primaryArtists, song.singers]
                .filter(Boolean)
                .join(' ');
              const candidateDur = parseInt(song.duration, 10) || 0;

              const titleOk = matchTitle(title || query, candidateName);
              const noUnwanted = !containsUnwantedTags(title || query, candidateName);
              const artistOk = matchArtist(artist || '', candidateArtists);
              const durationOk = matchDuration(durationSec, candidateDur);

              if (titleOk && noUnwanted && artistOk && durationOk) {
                matchedSong = song;
                break;
              }
            }

            if (matchedSong) {
              // Get highest quality download/stream URL (320kbps)
              const downloadUrls = matchedSong.downloadUrl;
              let audioUrl: string | undefined = undefined;

              if (Array.isArray(downloadUrls) && downloadUrls.length > 0) {
                audioUrl = downloadUrls[downloadUrls.length - 1]?.url || downloadUrls[0]?.url;
              } else if (typeof matchedSong.media_url === 'string') {
                audioUrl = matchedSong.media_url;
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
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  /**
   * Get candidate download stream URLs for offline saving
   */
  static async getDownloadStream(
    title?: string,
    artist?: string,
    videoId?: string,
    durationSec?: number
  ): Promise<string | null> {
    const streamInfo = await this.getAudioStream(title, artist, videoId, durationSec);
    return streamInfo?.url || null;
  }
}
