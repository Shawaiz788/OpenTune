/**
 * YouTube Music API Client + CORS-Safe Web Fallback
 *
 * - Native (Android/iOS): Calls InnerTube directly with proper WEB_REMIX headers & visitorData.
 * - Web (localhost / static): Uses same-origin Metro `/api/yt-proxy` when available, and
 *   seamlessly falls back to CORS-enabled Saavn catalog endpoints (`Access-Control-Allow-Origin: *`)
 *   so Home, Explore, Search, Album, Artist, and Playlist ALWAYS load rich live music!
 */
import { Platform } from 'react-native';
import {
  parseSearchResults,
  parseSuggestions,
  parseMusicItem,
  parseTwoRowItem,
  parseBrowseSections,
  ParsedBrowseSection,
  cleanThumbnail,
  isPlaceholderAvatar,
} from './ytmusic-parser';
import {
  buildClientContext,
  buildInnerTubeHeaders,
  getVisitorData,
  WEB_REMIX_CLIENT,
} from './innertube-clients';
import { Track, Artist, Album, Playlist } from '../types/music';

const SAAVN_API_BASE = 'https://saavn-api-zeta.vercel.app/api';

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function pickBestSaavnImage(images: any): string {
  if (typeof images === 'string') return images;
  if (!Array.isArray(images) || images.length === 0) return '';
  const best =
    images.find((i: any) => i.quality === '500x500') ||
    images[images.length - 1] ||
    images[0];
  return best?.url || best?.link || '';
}

function formatDuration(sec?: number): string | undefined {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return undefined;
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function mapSaavnSongToTrack(song: any): Track {
  const thumb = pickBestSaavnImage(song.image);
  const primaryArtists = Array.isArray(song.artists?.primary)
    ? song.artists.primary.map((a: any) => decodeHtmlEntities(a.name)).join(', ')
    : decodeHtmlEntities(song.primaryArtists || song.singers || 'Unknown Artist');
  const firstArtistId = song.artists?.primary?.[0]?.id
    ? `saavn_artist_${song.artists.primary[0].id}`
    : undefined;
  const durationSec = parseInt(song.duration, 10) || 0;

  return {
    id: `saavn_${song.id}`,
    videoId: `saavn_${song.id}`,
    title: decodeHtmlEntities(song.name || song.title || 'Unknown Track'),
    artist: primaryArtists || 'Unknown Artist',
    artistId: firstArtistId,
    album: decodeHtmlEntities(song.album?.name || ''),
    albumId: song.album?.id ? `saavn_album_${song.album.id}` : undefined,
    durationSec,
    duration: formatDuration(durationSec),
    thumbnail: thumb,
    highResThumbnail: thumb,
  };
}

function mapSaavnArtist(a: any): Artist {
  const rawThumb = pickBestSaavnImage(a.image);
  const thumb = isPlaceholderAvatar(rawThumb) ? '' : rawThumb;
  return {
    id: `saavn_artist_${a.id}`,
    browseId: `saavn_artist_${a.id}`,
    name: decodeHtmlEntities(a.name || a.title || 'Artist'),
    thumbnail: thumb,
  };
}

function mapSaavnAlbum(al: any): Album {
  const thumb = pickBestSaavnImage(al.image);
  const artist = Array.isArray(al.artists?.primary)
    ? al.artists.primary.map((a: any) => decodeHtmlEntities(a.name)).join(', ')
    : decodeHtmlEntities(al.artist || '');
  return {
    id: `saavn_album_${al.id}`,
    browseId: `saavn_album_${al.id}`,
    title: decodeHtmlEntities(al.name || al.title || 'Album'),
    artist,
    year: al.year ? String(al.year) : undefined,
    thumbnail: thumb,
  };
}

function mapSaavnPlaylist(pl: any): Playlist {
  const thumb = pickBestSaavnImage(pl.image);
  return {
    id: `saavn_playlist_${pl.id}`,
    playlistId: `saavn_playlist_${pl.id}`,
    title: decodeHtmlEntities(pl.name || pl.title || 'Playlist'),
    author: decodeHtmlEntities(pl.subtitle || pl.language || 'Curated'),
    thumbnail: thumb,
    trackCount: pl.songCount ? parseInt(pl.songCount, 10) : undefined,
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export class YTMusicService {
  private baseURL = 'https://music.youtube.com/youtubei/v1';
  private apiKey = process.env.EXPO_PUBLIC_YTMUSIC_API_KEY || '';
  private openRegionFallback = false;
  private webProxyAvailable: boolean | null = null;
  private context = {
    client: {
      hl: 'en',
      gl: 'US',
      clientName: WEB_REMIX_CLIENT.clientName,
      clientVersion: WEB_REMIX_CLIENT.clientVersion,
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
    const normalizedQuery = (query || '').normalize('NFC').trim();
    if (!normalizedQuery && !continuationToken) {
      return { results: [], continuationToken: null };
    }

    // Try InnerTube first (directly on native, or via Metro /api/yt-proxy on web)
    try {
      const filterParams = this.getFilterParams(filter);
      const params: any = continuationToken
        ? { continuation: continuationToken }
        : filterParams
        ? { query: normalizedQuery, params: filterParams }
        : { query: normalizedQuery };

      const context =
        region || language
          ? {
              client: {
                ...this.context.client,
                gl: region || this.context.client.gl,
                hl: language || this.context.client.hl,
              },
            }
          : this.context;

      const data = await this.makeRequestWithContext('search', params, context);
      const parsed = parseSearchResults(data);

      if (parsed.results.length === 0 && !this.openRegionFallback && region && region !== 'US') {
        this.openRegionFallback = true;
        const usData = await this.makeRequestWithContext('search', params, {
          client: { ...context.client, gl: 'US' },
        });
        const usParsed = parseSearchResults(usData);
        if (usParsed.results.length > 0) return usParsed;
      }

      if (parsed.results.length > 0) {
        return parsed;
      }
    } catch {
      // Fall through to CORS-safe Saavn catalog fallback
    }

    return this.searchViaSaavnFallback(normalizedQuery, filter);
  }

  private async searchViaSaavnFallback(
    query: string,
    filter?: string
  ): Promise<{ results: any[]; continuationToken: string | null }> {
    const q = encodeURIComponent(query);

    if (filter === 'artists') {
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/search/artists?query=${q}&limit=20`);
      const items: Artist[] = (json?.data?.results || []).map(mapSaavnArtist);
      // Prioritize artists with genuine portraits over empty/placeholder entries
      items.sort((a, b) => (b.thumbnail ? 1 : 0) - (a.thumbnail ? 1 : 0));
      return { results: items, continuationToken: null };
    }

    if (filter === 'albums') {
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/search/albums?query=${q}&limit=15`);
      const items = json?.data?.results || [];
      return { results: items.map(mapSaavnAlbum), continuationToken: null };
    }

    if (filter === 'playlists' || filter === 'featured_playlists' || filter === 'community_playlists') {
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/search/playlists?query=${q}&limit=15`);
      const items = json?.data?.results || [];
      return { results: items.map(mapSaavnPlaylist), continuationToken: null };
    }

    // Default: songs
    const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/search/songs?query=${q}&limit=20`);
    const items = json?.data?.results || [];
    return { results: items.map(mapSaavnSongToTrack), continuationToken: null };
  }

  async getSearchSuggestions(query: string): Promise<string[]> {
    if (!query || query.trim() === '') return [];
    try {
      const data = await this.makeRequest('music/get_search_suggestions', {
        input: query.normalize('NFC'),
      });
      const parsed = parseSuggestions(data);
      if (parsed.length > 0) return parsed;
    } catch {
      // Fall back to Saavn top results for suggestions
    }

    const json = await fetchJsonWithTimeout(
      `${SAAVN_API_BASE}/search/songs?query=${encodeURIComponent(query.trim())}&limit=6`,
      3000
    );
    const items = json?.data?.results || [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of items) {
      const name = decodeHtmlEntities(s?.name || '').trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        out.push(name);
      }
    }
    return out;
  }

  async getSong(videoId: string): Promise<Track | null> {
    if (videoId.startsWith('saavn_')) {
      const rawId = videoId.replace(/^saavn_/, '');
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/songs/${encodeURIComponent(rawId)}`);
      const song = Array.isArray(json?.data) ? json.data[0] : json?.data;
      return song ? mapSaavnSongToTrack(song) : null;
    }

    try {
      const data = await this.makeRequest('player', { videoId });
      const details = data?.videoDetails || {};
      if (!details.videoId) return null;

      const durationSec = parseInt(details.lengthSeconds || '0', 10);
      const rawThumbnail = details.thumbnail?.thumbnails?.slice(-1)[0]?.url;

      return {
        id: details.videoId,
        videoId: details.videoId,
        title: details.title || 'Unknown Track',
        artist: details.author || 'Unknown Artist',
        duration: formatDuration(durationSec),
        durationSec,
        thumbnail: cleanThumbnail(rawThumbnail),
        highResThumbnail: cleanThumbnail(rawThumbnail, true),
      };
    } catch {
      return null;
    }
  }

  async getAlbum(browseId: string): Promise<Album | null> {
    if (browseId.startsWith('saavn_album_')) {
      const rawId = browseId.replace(/^saavn_album_/, '');
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/albums?id=${encodeURIComponent(rawId)}`);
      const al = json?.data;
      if (!al) return null;
      const tracks = Array.isArray(al.songs) ? al.songs.map(mapSaavnSongToTrack) : [];
      return {
        ...mapSaavnAlbum(al),
        trackCount: tracks.length,
        tracks,
      };
    }

    try {
      const data = await this.makeRequest('browse', { browseId });

      const singleColumn =
        data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer?.contents;
      const twoColumnPrimary =
        data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer?.contents;
      const twoColumnSecondary =
        data?.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer
          ?.contents;

      let title = '';
      let artist = '';
      let rawThumbnail = '';
      let year = '';

      const oldHeader =
        data?.header?.musicDetailHeaderRenderer ||
        data?.header?.musicImmersiveHeaderRenderer ||
        data?.header?.musicVisualHeaderRenderer;

      if (oldHeader) {
        title = oldHeader.title?.runs?.[0]?.text || '';
        const subtitleRuns = oldHeader.subtitle?.runs || oldHeader.straplineTextOne?.runs || [];
        artist =
          subtitleRuns.find((r: any) => r.navigationEndpoint)?.text ||
          subtitleRuns[0]?.text ||
          '';
        rawThumbnail =
          oldHeader.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
          oldHeader.thumbnail?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]
            ?.url ||
          '';
      }

      const primaryContents = twoColumnPrimary || singleColumn || [];
      for (const section of primaryContents) {
        if (section.musicResponsiveHeaderRenderer) {
          const h = section.musicResponsiveHeaderRenderer;
          title = h.title?.runs?.[0]?.text || title;
          const subtitleRuns = h.straplineTextOne?.runs || h.subtitle?.runs || [];
          artist =
            subtitleRuns.find((r: any) => r.navigationEndpoint)?.text ||
            subtitleRuns[0]?.text ||
            artist;
          rawThumbnail =
            h.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
            rawThumbnail;
          for (const run of h.subtitle?.runs || []) {
            const yearMatch = run.text?.match(/\d{4}/);
            if (yearMatch) year = yearMatch[0];
          }
        }
        if (section.musicDescriptionShelfRenderer) {
          const subHeader =
            section.musicDescriptionShelfRenderer.subheader?.runs?.[0]?.text || '';
          const yearMatch = subHeader.match(/\d{4}/);
          if (yearMatch && !year) year = yearMatch[0];
        }
      }

      const trackContents = twoColumnSecondary || singleColumn || [];
      const tracks: Track[] = [];
      for (const section of trackContents) {
        for (const item of section.musicShelfRenderer?.contents || []) {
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
        thumbnail: cleanThumbnail(rawThumbnail, true),
        year,
        trackCount: tracks.length,
        tracks,
      };
    } catch {
      return null;
    }
  }

  async getArtist(browseId: string): Promise<Artist | null> {
    if (browseId.startsWith('saavn_artist_')) {
      const rawId = browseId.replace(/^saavn_artist_/, '');
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/artists/${encodeURIComponent(rawId)}`);
      const ar = json?.data;
      if (!ar) return null;
      return {
        id: browseId,
        browseId,
        name: decodeHtmlEntities(ar.name || 'Artist'),
        thumbnail: pickBestSaavnImage(ar.image),
        subscribers: ar.followerCount
          ? `${Number(ar.followerCount).toLocaleString()} followers`
          : undefined,
        description: Array.isArray(ar.bio)
          ? ar.bio.map((b: any) => b.text).filter(Boolean).join('\n\n')
          : undefined,
        topSongs: Array.isArray(ar.topSongs) ? ar.topSongs.map(mapSaavnSongToTrack) : [],
        albums: Array.isArray(ar.topAlbums) ? ar.topAlbums.map(mapSaavnAlbum) : [],
        singles: Array.isArray(ar.singles) ? ar.singles.map(mapSaavnAlbum) : [],
      };
    }

    try {
      const data = await this.makeRequest('browse', { browseId });
      const header =
        data?.header?.musicImmersiveHeaderRenderer ||
        data?.header?.musicVisualHeaderRenderer ||
        {};
      const contents =
        data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer?.contents || [];

      const topSongs: Track[] = [];
      const albums: Album[] = [];
      const singles: Album[] = [];

      for (const section of contents) {
        const shelf = section.musicShelfRenderer;
        const carousel = section.musicCarouselShelfRenderer;

        if (shelf) {
          const t = shelf.title?.runs?.[0]?.text?.toLowerCase() || '';
          if (t.includes('song')) {
            for (const item of shelf.contents || []) {
              const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
              if (parsed && 'title' in parsed) topSongs.push(parsed as Track);
            }
          }
        }

        if (carousel) {
          const t =
            carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs?.[0]?.text?.toLowerCase() ||
            '';
          const items = (carousel.contents || [])
            .map((item: any) => parseTwoRowItem(item.musicTwoRowItemRenderer))
            .filter(Boolean);
          if (t.includes('album')) {
            albums.push(
              ...items.map((i: any) => ({
                id: i.browseId || '',
                browseId: i.browseId,
                title: i.title,
                thumbnail: i.highResThumbnail || i.thumbnail,
                year: i.subtitle?.match(/\d{4}/)?.[0],
              }))
            );
          } else if (t.includes('single')) {
            singles.push(
              ...items.map((i: any) => ({
                id: i.browseId || '',
                browseId: i.browseId,
                title: i.title,
                thumbnail: i.highResThumbnail || i.thumbnail,
                year: i.subtitle?.match(/\d{4}/)?.[0],
              }))
            );
          }
        }
      }

      const rawThumbnail =
        header.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url;

      return {
        id: browseId,
        browseId,
        name: header.title?.runs?.[0]?.text || '',
        description: header.description?.runs?.[0]?.text,
        thumbnail: cleanThumbnail(rawThumbnail, true),
        subscribers:
          header.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText?.runs?.[0]?.text,
        topSongs,
        albums,
        singles,
      };
    } catch {
      return null;
    }
  }

  async getPlaylist(playlistId: string): Promise<Playlist | null> {
    if (playlistId.startsWith('saavn_playlist_')) {
      const rawId = playlistId.replace(/^saavn_playlist_/, '');
      const json = await fetchJsonWithTimeout(`${SAAVN_API_BASE}/playlists?id=${encodeURIComponent(rawId)}&limit=50`);
      const pl = json?.data;
      if (!pl) return null;
      const tracks = Array.isArray(pl.songs) ? pl.songs.map(mapSaavnSongToTrack) : [];
      return {
        id: playlistId,
        playlistId,
        title: decodeHtmlEntities(pl.name || pl.title || 'Playlist'),
        author: decodeHtmlEntities(pl.description || pl.language || 'Curated'),
        description: decodeHtmlEntities(pl.description || ''),
        thumbnail: pickBestSaavnImage(pl.image),
        trackCount: tracks.length,
        tracks,
      };
    }

    try {
      const browseId = `VL${playlistId.replace(/^VL/, '')}`;
      const data = await this.makeRequest('browse', { browseId });

      const primaryContents =
        data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer?.contents || [];
      let title = '';
      let author = '';
      let description = '';
      let rawThumbnail = '';

      for (const section of primaryContents) {
        if (section.musicResponsiveHeaderRenderer) {
          const h = section.musicResponsiveHeaderRenderer;
          title = h.title?.runs?.[0]?.text || '';
          const subtitleRuns = h.straplineTextOne?.runs || [];
          author =
            subtitleRuns.find((r: any) => r.navigationEndpoint)?.text ||
            subtitleRuns[0]?.text ||
            '';
          description =
            h.description?.musicDescriptionShelfRenderer?.description?.runs?.[0]?.text || '';
          rawThumbnail =
            h.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || '';
        }
      }

      const oldHeader =
        data?.header?.musicDetailHeaderRenderer ||
        data?.header?.musicEditablePlaylistDetailHeaderRenderer?.header?.musicDetailHeaderRenderer;
      if (oldHeader && !title) {
        title = oldHeader.title?.runs?.[0]?.text || '';
        const subtitleRuns = oldHeader.subtitle?.runs || [];
        author =
          subtitleRuns.find((r: any) => r.navigationEndpoint)?.text ||
          subtitleRuns[0]?.text ||
          '';
        rawThumbnail =
          oldHeader.thumbnail?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]
            ?.url ||
          oldHeader.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
          '';
      }

      const secondaryContents =
        data?.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer
          ?.contents || [];
      const tracks: Track[] = [];

      for (const section of secondaryContents) {
        if (section.musicPlaylistShelfRenderer) {
          for (const item of section.musicPlaylistShelfRenderer.contents || []) {
            const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
            if (parsed && 'title' in parsed) tracks.push(parsed as Track);
          }
        }
        if (section.musicShelfRenderer) {
          for (const item of section.musicShelfRenderer.contents || []) {
            const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
            if (parsed && 'title' in parsed) tracks.push(parsed as Track);
          }
        }
      }

      if (tracks.length === 0) {
        const singleColumn =
          data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
            ?.sectionListRenderer?.contents || [];
        for (const section of singleColumn) {
          if (section.musicShelfRenderer) {
            for (const item of section.musicShelfRenderer.contents || []) {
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
        thumbnail: cleanThumbnail(rawThumbnail, true),
        trackCount: tracks.length,
        tracks,
      };
    } catch {
      return null;
    }
  }

  /**
   * Square-style real YouTube Music Charts (`FEmusic_charts`):
   * Returns ranked Top Artists (with real GoogleUserContent portraits) and official Chart playlists.
   */
  async getCharts(country?: string): Promise<{
    topArtists: Artist[];
    chartPlaylists: Playlist[];
  }> {
    try {
      const params: any = { browseId: 'FEmusic_charts' };
      if (country) {
        params.formData = { selectedValues: [country] };
      }
      const data = await this.makeRequest('browse', params);
      const contents =
        data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer?.contents || [];
      const sections = parseBrowseSections(contents);

      const topArtists: Artist[] = [];
      const chartPlaylists: Playlist[] = [];

      for (const sec of sections) {
        for (const a of sec.artists) {
          if (a.name && a.thumbnail && !isPlaceholderAvatar(a.thumbnail)) {
            topArtists.push(a);
          }
        }
        for (const p of sec.playlists) {
          if (p.id && p.title) {
            chartPlaylists.push(p);
          }
        }
      }

      return { topArtists, chartPlaylists };
    } catch {
      return { topArtists: [], chartPlaylists: [] };
    }
  }

  /**
   * Square-style YouTube Music Home feed (`FEmusic_home` + continuation page 2):
   * Fetches page 1 AND follows the continuation token where Song Mixes, Fresh Drops,
   * and New Releases live.
   */
  async getHomeSections(): Promise<ParsedBrowseSection[]> {
    try {
      const page1 = await this.makeRequest('browse', { browseId: 'FEmusic_home' });
      const slr =
        page1?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer;
      const sections = parseBrowseSections(slr?.contents || []);

      const continuation = slr?.continuations?.[0]?.nextContinuationData?.continuation;
      if (continuation) {
        try {
          const page2 = await this.makeRequest('browse', { continuation });
          const contContents =
            page2?.continuationContents?.sectionListContinuation?.contents || [];
          sections.push(...parseBrowseSections(contContents));
        } catch {
          // Keep page 1 sections if continuation fails
        }
      }

      return sections;
    } catch {
      return [];
    }
  }

  async getWatchPlaylist(
    videoId?: string,
    playlistId?: string,
    radio = false,
    shuffle = false,
    limit = 25
  ): Promise<{ tracks: Track[] }> {
    if (videoId && videoId.startsWith('saavn_')) {
      const rawId = videoId.replace(/^saavn_/, '');
      const json = await fetchJsonWithTimeout(
        `${SAAVN_API_BASE}/songs/${encodeURIComponent(rawId)}/suggestions?limit=${limit}`
      );
      const items = Array.isArray(json?.data) ? json.data : [];
      return { tracks: items.map(mapSaavnSongToTrack) };
    }

    try {
      const resolvedPlaylistId =
        playlistId || (radio && videoId ? `RDAMVM${videoId}` : undefined);
      const data = await this.makeRequest('next', {
        videoId,
        playlistId: resolvedPlaylistId,
        isAudioOnly: true,
        enablePersistentPlaylistPanel: true,
        shuffle,
      });
      const contents =
        data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer
          ?.watchNextTabbedResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer
          ?.content?.playlistPanelRenderer?.contents || [];

      const tracks: Track[] = contents
        .map((item: any) => {
          const video = item.playlistPanelVideoRenderer;
          if (!video || !video.videoId) return null;
          const rawThumbnail =
            video.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
            video.thumbnail?.thumbnails?.[0]?.url;
          return {
            id: video.videoId,
            videoId: video.videoId,
            title: video.title?.runs?.[0]?.text || 'Track',
            artist: video.shortBylineText?.runs?.[0]?.text || 'Artist',
            thumbnail: cleanThumbnail(rawThumbnail),
            highResThumbnail: cleanThumbnail(rawThumbnail, true),
          } as Track;
        })
        .filter(Boolean);

      return { tracks: tracks.slice(0, limit) };
    } catch {
      return { tracks: [] };
    }
  }

  private async makeRequest(endpoint: string, params: any) {
    const visitorData = Platform.OS === 'web' ? null : await getVisitorData();
    const context = buildClientContext(WEB_REMIX_CLIENT, {
      gl: 'US',
      hl: 'en',
      visitorData,
    });
    return this.makeRequestWithContext(endpoint, params, context, visitorData);
  }

  private async makeRequestWithContext(
    endpoint: string,
    params: any,
    context: any,
    visitorDataOverride?: string | null
  ) {
    const query = this.apiKey ? `?key=${this.apiKey}&prettyPrint=false` : '?prettyPrint=false';
    const targetUrl = `${this.baseURL}/${endpoint}${query}`;

    // On Web, route through Metro's `/api/yt-proxy` to avoid browser CORS blocks!
    if (Platform.OS === 'web') {
      if (this.webProxyAvailable === false) {
        throw new Error('Web proxy unavailable');
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const proxyRes = await fetch('/api/yt-proxy', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            method: 'POST',
            headers: buildInnerTubeHeaders(WEB_REMIX_CLIENT, null),
            body: { context, ...params },
          }),
        });
        clearTimeout(timeout);

        if (proxyRes.status === 404 || proxyRes.status === 405) {
          this.webProxyAvailable = false;
          throw new Error('Web proxy not mounted');
        }
        const contentType = proxyRes.headers.get('content-type') || '';
        if (!proxyRes.ok || !contentType.includes('application/json')) {
          throw new Error(`Proxy status ${proxyRes.status}`);
        }
        const json = await proxyRes.json();
        this.webProxyAvailable = true;
        return json;
      } catch (err) {
        clearTimeout(timeout);
        throw err;
      }
    }

    // Native (Android / iOS): direct InnerTube call with visitorData & retry
    const visitorData =
      visitorDataOverride !== undefined ? visitorDataOverride : await getVisitorData();
    const headers = buildInnerTubeHeaders(WEB_REMIX_CLIENT, visitorData);
    const enrichedContext = visitorData
      ? { ...context, client: { ...context.client, visitorData } }
      : context;

    let lastError: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(targetUrl, {
          method: 'POST',
          signal: controller.signal,
          headers,
          body: JSON.stringify({ context: enrichedContext, ...params }),
        });
        clearTimeout(timeout);
        if (!response.ok && response.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
          continue;
        }
        return await response.json();
      } catch (err) {
        clearTimeout(timeout);
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
        }
      }
    }
    throw lastError || new Error(`InnerTube request failed: ${endpoint}`);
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
