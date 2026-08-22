/**
 * YouTube Music API Client for Standalone App
 */
import {
  parseSearchResults,
  parseSuggestions,
  parseMusicItem,
  parseTwoRowItem,
  cleanThumbnail,
} from './ytmusic-parser';
import { Track, Artist, Album, Playlist } from '../types/music';

export class YTMusicService {
  private baseURL = 'https://music.youtube.com/youtubei/v1';
  private apiKey = process.env.EXPO_PUBLIC_YTMUSIC_API_KEY || '';
  private context = {
    client: {
      hl: 'en',
      gl: 'US',
      clientName: 'WEB_REMIX',
      clientVersion: '1.20251015.03.00',
      platform: 'DESKTOP',
      utcOffsetMinutes: 0,
    },
  };

  async search(
    query: string,
    filter?: string,
    continuationToken?: string,
    region?: string,
    language?: string
  ): Promise<{ results: any[]; continuationToken: string | null }> {
    const normalizedQuery = (query || '').normalize('NFC');
    const filterParams = this.getFilterParams(filter);

    const params: any = continuationToken
      ? { continuation: continuationToken }
      : filterParams
      ? { query: normalizedQuery, params: filterParams }
      : { query: normalizedQuery };

    const context = region || language
      ? {
          client: {
            ...this.context.client,
            gl: region || this.context.client.gl,
            hl: language || this.context.client.hl,
          },
        }
      : this.context;

    const data = await this.makeRequestWithContext('search', params, context);
    return parseSearchResults(data);
  }

  async getSearchSuggestions(query: string): Promise<string[]> {
    if (!query || query.trim() === '') return [];
    try {
      const data = await this.makeRequest('music/get_search_suggestions', {
        input: query.normalize('NFC'),
      });
      return parseSuggestions(data);
    } catch {
      return [];
    }
  }

  async getSong(videoId: string): Promise<Track | null> {
    try {
      const data = await this.makeRequest('player', { videoId });
      const details = data?.videoDetails || {};
      if (!details.videoId) return null;

      const durationSec = parseInt(details.lengthSeconds || '0', 10);
      const minutes = Math.floor(durationSec / 60);
      const seconds = durationSec % 60;
      const duration = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

      const rawThumbnail = details.thumbnail?.thumbnails?.slice(-1)[0]?.url;

      return {
        id: details.videoId,
        videoId: details.videoId,
        title: details.title || 'Unknown Track',
        artist: details.author || 'Unknown Artist',
        duration,
        durationSec,
        thumbnail: cleanThumbnail(rawThumbnail),
        highResThumbnail: cleanThumbnail(rawThumbnail, true),
      };
    } catch {
      return null;
    }
  }

  async getAlbum(browseId: string): Promise<Album | null> {
    try {
      const data = await this.makeRequest('browse', { browseId });

      const singleColumn = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents;
      const twoColumnPrimary = data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents;
      const twoColumnSecondary = data?.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer?.contents;

      let title = '', artist = '', rawThumbnail = '', year = '';

      const oldHeader = data?.header?.musicDetailHeaderRenderer ||
        data?.header?.musicImmersiveHeaderRenderer ||
        data?.header?.musicVisualHeaderRenderer;

      if (oldHeader) {
        title = oldHeader.title?.runs?.[0]?.text || '';
        const subtitleRuns = oldHeader.subtitle?.runs || oldHeader.straplineTextOne?.runs || [];
        artist = subtitleRuns.find((r: any) => r.navigationEndpoint)?.text || subtitleRuns[0]?.text || '';
        rawThumbnail = oldHeader.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
          oldHeader.thumbnail?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || '';
      }

      const primaryContents = twoColumnPrimary || singleColumn || [];
      for (const section of primaryContents) {
        if (section.musicResponsiveHeaderRenderer) {
          const h = section.musicResponsiveHeaderRenderer;
          title = h.title?.runs?.[0]?.text || title;
          const subtitleRuns = h.straplineTextOne?.runs || h.subtitle?.runs || [];
          artist = subtitleRuns.find((r: any) => r.navigationEndpoint)?.text || subtitleRuns[0]?.text || artist;
          rawThumbnail = h.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || rawThumbnail;
          for (const run of (h.subtitle?.runs || [])) {
            const yearMatch = run.text?.match(/\d{4}/);
            if (yearMatch) year = yearMatch[0];
          }
        }
        if (section.musicDescriptionShelfRenderer) {
          const subHeader = section.musicDescriptionShelfRenderer.subheader?.runs?.[0]?.text || '';
          const yearMatch = subHeader.match(/\d{4}/);
          if (yearMatch && !year) year = yearMatch[0];
        }
      }

      const trackContents = twoColumnSecondary || singleColumn || [];
      const tracks: Track[] = [];
      for (const section of trackContents) {
        for (const item of (section.musicShelfRenderer?.contents || [])) {
          const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
          if (parsed && 'title' in parsed) {
            tracks.push(parsed as Track);
          }
        }
      }

      return {
        id: browseId,
        browseId,
        title,
        artist,
        thumbnail: cleanThumbnail(rawThumbnail),
        year,
        trackCount: tracks.length,
        tracks,
      };
    } catch {
      return null;
    }
  }

  async getArtist(browseId: string): Promise<Artist | null> {
    try {
      const data = await this.makeRequest('browse', { browseId });
      const header = data?.header?.musicImmersiveHeaderRenderer || data?.header?.musicVisualHeaderRenderer || {};
      const contents = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

      const topSongs: Track[] = [];
      const albums: Album[] = [];
      const singles: Album[] = [];

      for (const section of contents) {
        const shelf = section.musicShelfRenderer;
        const carousel = section.musicCarouselShelfRenderer;

        if (shelf) {
          const t = shelf.title?.runs?.[0]?.text?.toLowerCase() || '';
          if (t.includes('song')) {
            for (const item of (shelf.contents || [])) {
              const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
              if (parsed && 'title' in parsed) topSongs.push(parsed as Track);
            }
          }
        }

        if (carousel) {
          const t = carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs?.[0]?.text?.toLowerCase() || '';
          const items = (carousel.contents || []).map((item: any) => parseTwoRowItem(item.musicTwoRowItemRenderer)).filter(Boolean);
          if (t.includes('album')) {
            albums.push(...items.map((i: any) => ({
              id: i.browseId || '',
              browseId: i.browseId,
              title: i.title,
              thumbnail: i.thumbnail,
              year: i.subtitle?.match(/\d{4}/)?.[0],
            })));
          } else if (t.includes('single')) {
            singles.push(...items.map((i: any) => ({
              id: i.browseId || '',
              browseId: i.browseId,
              title: i.title,
              thumbnail: i.thumbnail,
              year: i.subtitle?.match(/\d{4}/)?.[0],
            })));
          }
        }
      }

      const rawThumbnail = header.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url;

      return {
        id: browseId,
        browseId,
        name: header.title?.runs?.[0]?.text || '',
        description: header.description?.runs?.[0]?.text,
        thumbnail: cleanThumbnail(rawThumbnail, true),
        subscribers: header.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText?.runs?.[0]?.text,
        topSongs,
        albums,
        singles,
      };
    } catch {
      return null;
    }
  }

  async getPlaylist(playlistId: string): Promise<Playlist | null> {
    try {
      const browseId = `VL${playlistId.replace(/^VL/, '')}`;
      const data = await this.makeRequest('browse', { browseId });

      const primaryContents = data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
      let title = '', author = '', description = '', rawThumbnail = '';

      for (const section of primaryContents) {
        if (section.musicResponsiveHeaderRenderer) {
          const h = section.musicResponsiveHeaderRenderer;
          title = h.title?.runs?.[0]?.text || '';
          const subtitleRuns = h.straplineTextOne?.runs || [];
          author = subtitleRuns.find((r: any) => r.navigationEndpoint)?.text || subtitleRuns[0]?.text || '';
          description = h.description?.musicDescriptionShelfRenderer?.description?.runs?.[0]?.text || '';
          rawThumbnail = h.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || '';
        }
      }

      const oldHeader = data?.header?.musicDetailHeaderRenderer ||
        data?.header?.musicEditablePlaylistDetailHeaderRenderer?.header?.musicDetailHeaderRenderer;
      if (oldHeader && !title) {
        title = oldHeader.title?.runs?.[0]?.text || '';
        const subtitleRuns = oldHeader.subtitle?.runs || [];
        author = subtitleRuns.find((r: any) => r.navigationEndpoint)?.text || subtitleRuns[0]?.text || '';
        rawThumbnail = oldHeader.thumbnail?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
          oldHeader.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || '';
      }

      const secondaryContents = data?.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer?.contents || [];
      const tracks: Track[] = [];

      for (const section of secondaryContents) {
        if (section.musicPlaylistShelfRenderer) {
          for (const item of (section.musicPlaylistShelfRenderer.contents || [])) {
            const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
            if (parsed && 'title' in parsed) tracks.push(parsed as Track);
          }
        }
        if (section.musicShelfRenderer) {
          for (const item of (section.musicShelfRenderer.contents || [])) {
            const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
            if (parsed && 'title' in parsed) tracks.push(parsed as Track);
          }
        }
      }

      if (tracks.length === 0) {
        const singleColumn = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
        for (const section of singleColumn) {
          if (section.musicShelfRenderer) {
            for (const item of (section.musicShelfRenderer.contents || [])) {
              const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
              if (parsed && 'title' in parsed) tracks.push(parsed as Track);
            }
          }
        }
      }

      return {
        id: playlistId.replace(/^VL/, ''),
        playlistId: playlistId.replace(/^VL/, ''),
        title,
        author,
        description,
        thumbnail: cleanThumbnail(rawThumbnail),
        trackCount: tracks.length,
        tracks,
      };
    } catch {
      return null;
    }
  }

  async getWatchPlaylist(
    videoId?: string,
    playlistId?: string,
    radio = false,
    shuffle = false,
    limit = 25
  ): Promise<{ tracks: Track[] }> {
    try {
      const data = await this.makeRequest('next', { videoId, playlistId, radio, shuffle });
      const contents = data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer
        ?.tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents || [];

      const tracks: Track[] = contents.map((item: any) => {
        const video = item.playlistPanelVideoRenderer;
        if (!video || !video.videoId) return null;
        const rawThumbnail = video.thumbnail?.thumbnails?.slice(-1)[0]?.url || video.thumbnail?.thumbnails?.[0]?.url;
        return {
          id: video.videoId,
          videoId: video.videoId,
          title: video.title?.runs?.[0]?.text || 'Track',
          artist: video.shortBylineText?.runs?.[0]?.text || 'Artist',
          thumbnail: cleanThumbnail(rawThumbnail),
          highResThumbnail: cleanThumbnail(rawThumbnail, true),
        } as Track;
      }).filter(Boolean);

      return { tracks: tracks.slice(0, limit) };
    } catch {
      return { tracks: [] };
    }
  }

  async getRelated(videoId: string): Promise<Track[]> {
    try {
      const url = `https://www.youtube.com/youtubei/v1/next?key=${this.apiKey}`;
      const body = { videoId, context: { client: { clientName: 'WEB', clientVersion: '2.20251013.01.00' } } };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();

      const secondaryResults = data?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults?.results || [];
      const results: Track[] = [];

      for (const item of secondaryResults) {
        if (item.compactVideoRenderer) {
          const video = item.compactVideoRenderer;
          const rawThumb = video.thumbnail?.thumbnails?.slice(-1)[0]?.url;
          if (video.videoId) {
            results.push({
              id: video.videoId,
              videoId: video.videoId,
              title: video.title?.simpleText || video.title?.runs?.[0]?.text || 'Track',
              artist: video.shortBylineText?.runs?.[0]?.text || 'Artist',
              duration: video.lengthText?.simpleText,
              thumbnail: cleanThumbnail(rawThumb),
              highResThumbnail: cleanThumbnail(rawThumb, true),
            });
          }
        }
      }

      return results.slice(0, 20);
    } catch {
      return [];
    }
  }

  private async makeRequest(endpoint: string, params: any) {
    const url = this.apiKey ? `${this.baseURL}/${endpoint}?key=${this.apiKey}` : `${this.baseURL}/${endpoint}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: this.context, ...params }),
    });
    return response.json();
  }

  private async makeRequestWithContext(endpoint: string, params: any, context: any) {
    const url = this.apiKey ? `${this.baseURL}/${endpoint}?key=${this.apiKey}` : `${this.baseURL}/${endpoint}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, ...params }),
    });
    return response.json();
  }

  private getFilterParams(filter?: string): string | undefined {
    if (!filter) return undefined;
    const filterMap: Record<string, string> = {
      songs: 'EgWKAQIIAWoKEAkQAxAEEAoQBQ%3D%3D',
      videos: 'EgWKAQIQAWoKEAkQAxAEEAoQBQ%3D%3D',
      albums: 'EgWKAQIYAWoKEAkQAxAEEAoQBQ%3D%3D',
      artists: 'EgWKAQIgAWoKEAkQAxAEEAoQBQ%3D%3D',
      playlists: 'EgWKAQIoAWoKEAkQAxAEEAoQBQ%3D%3D',
      community_playlists: 'EgeKAQQoAEABagoQAxAEEAkQChAF',
      featured_playlists: 'EgeKAQQoADgBagoQAxAEEAkQChAF',
    };
    return filterMap[filter] || undefined;
  }
}

export const ytmusic = new YTMusicService();
