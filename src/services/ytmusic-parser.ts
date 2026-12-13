/**
 * YouTube Music response parsers for React Native
 */
import { Track, Artist, Album, Playlist } from '../types/music';

export function parseSearchResults(data: any): { results: any[]; continuationToken: string | null } {
  const results: any[] = [];
  let continuationToken: string | null = null;

  // Handle continuation responses
  const actions = data?.onResponseReceivedCommands || [];
  for (const action of actions) {
    const items = action?.appendContinuationItemsAction?.continuationItems || [];
    for (const entry of items) {
      if (entry.musicShelfRenderer || entry.musicShelfContinuation) {
        const shelf = entry.musicShelfRenderer || entry.musicShelfContinuation;
        for (const item of (shelf.contents || [])) {
          const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
          if (parsed) results.push(parsed);
        }
        continuationToken = shelf.continuations?.[0]?.nextContinuationData?.continuation || continuationToken;
      }
      if (entry.continuationItemRenderer) {
        continuationToken = entry.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token || continuationToken;
      }
    }
  }

  // Handle initial results
  if (results.length === 0) {
    const sections = data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    for (const section of sections) {
      if (section.musicCardShelfRenderer) {
        const topResult = parseTopResultCard(section.musicCardShelfRenderer);
        if (topResult) results.push(topResult);
      }
      if (section.musicShelfRenderer) {
        for (const item of (section.musicShelfRenderer.contents || [])) {
          const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
          if (parsed) results.push(parsed);
        }
        continuationToken = section.musicShelfRenderer.continuations?.[0]?.nextContinuationData?.continuation || continuationToken;
      }
    }
  }

  return { results, continuationToken };
}

export function parseTopResultCard(card: any): any {
  if (!card) return null;

  const title = card.title?.runs?.[0]?.text;
  const subtitleRuns = card.subtitle?.runs || [];
  const thumbnail = card.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
                    card.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.[0]?.url;
  const videoId = card.onTap?.watchEndpoint?.videoId || card.buttons?.[0]?.buttonRenderer?.command?.watchEndpoint?.videoId;
  const browseId = card.onTap?.browseEndpoint?.browseId;

  const subtitleText = subtitleRuns.map((r: any) => r.text).join('');
  let resultType = 'song';
  const lower = subtitleText.toLowerCase();
  if (lower.includes('video') || lower.includes('vidéo')) resultType = 'video';
  else if (lower.includes('artist') || lower.includes('artiste')) resultType = 'artist';
  else if (lower.includes('album')) resultType = 'album';
  else if (lower.includes('playlist')) resultType = 'playlist';

  const artistRun = subtitleRuns.find((r: any) =>
    r.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType === 'MUSIC_PAGE_TYPE_ARTIST'
  );
  const artistName = artistRun?.text || subtitleRuns[0]?.text || '';
  const artistId = artistRun?.navigationEndpoint?.browseEndpoint?.browseId;

  if (resultType === 'artist') {
    return {
      type: 'artist',
      id: browseId || '',
      browseId,
      name: title,
      thumbnail: cleanThumbnail(thumbnail),
    };
  }

  if (resultType === 'album') {
    return {
      type: 'album',
      id: browseId || '',
      browseId,
      title,
      artist: artistName,
      thumbnail: cleanThumbnail(thumbnail),
    };
  }

  if (resultType === 'playlist') {
    return {
      type: 'playlist',
      id: browseId?.replace(/^VL/, '') || '',
      playlistId: browseId?.replace(/^VL/, ''),
      title,
      author: artistName,
      thumbnail: cleanThumbnail(thumbnail),
    };
  }

  return {
    type: 'song',
    id: videoId || browseId || '',
    videoId,
    title,
    artist: artistName,
    artistId,
    thumbnail: cleanThumbnail(thumbnail),
    highResThumbnail: cleanThumbnail(thumbnail, true),
    resultType: 'song',
  };
}

export function parseSuggestions(data: any): string[] {
  const suggestions: string[] = [];
  const contents = data?.contents?.[0]?.searchSuggestionsSectionRenderer?.contents || data?.contents || [];
  for (const content of contents) {
    const runs = content?.searchSuggestionRenderer?.suggestion?.runs || [];
    const text = runs.map((r: any) => r.text).join('');
    if (text) suggestions.push(text);
  }
  return suggestions;
}

export function parseMusicItem(item: any): Track | Artist | Album | null {
  if (!item) return null;

  const title = item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.text;
  const rawThumbnail = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
                       item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.[0]?.url;
  const thumbnail = cleanThumbnail(rawThumbnail);
  const highResThumbnail = cleanThumbnail(rawThumbnail, true);

  const videoId = item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
    ?.playNavigationEndpoint?.watchEndpoint?.videoId ||
    item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId;

  const browseId = item.navigationEndpoint?.browseEndpoint?.browseId ||
    item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId;

  const subtitleRuns = item.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const artistRun = subtitleRuns.find((r: any) =>
    r.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType === 'MUSIC_PAGE_TYPE_ARTIST'
  );
  const artistName = artistRun?.text || subtitleRuns[0]?.text || '';
  const artistId = artistRun?.navigationEndpoint?.browseEndpoint?.browseId;

  const albumRun = subtitleRuns.find((r: any) =>
    r.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType === 'MUSIC_PAGE_TYPE_ALBUM'
  );
  const albumTitle = albumRun?.text;
  const albumId = albumRun?.navigationEndpoint?.browseEndpoint?.browseId;

  const duration = item.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text;

  // Duration in seconds parser
  let durationSec = 0;
  if (duration) {
    const parts = duration.split(':').map((p: string) => parseInt(p, 10) || 0);
    if (parts.length === 2) durationSec = parts[0] * 60 + parts[1];
    else if (parts.length === 3) durationSec = parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  if (browseId?.startsWith('UC') && !videoId) {
    const subscribers =
      subtitleRuns.map((r: any) => r.text).join('').trim() || undefined;
    return {
      id: browseId,
      browseId,
      name: title || '',
      subscribers,
      thumbnail: highResThumbnail || thumbnail,
    } as Artist;
  }

  if (browseId?.startsWith('MPRE') && !videoId) {
    return {
      id: browseId,
      browseId,
      title: title || '',
      artist: artistName,
      thumbnail,
    } as Album;
  }

  if (!title) return null;

  return {
    id: videoId || browseId || Math.random().toString(),
    videoId: videoId || undefined,
    title,
    artist: artistName,
    artistId,
    album: albumTitle,
    albumId,
    duration,
    durationSec,
    thumbnail,
    highResThumbnail,
  } as Track;
}

export function parseTwoRowItem(item: any): any {
  if (!item) return null;
  const rawThumbnail = item.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
                       item.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails?.[0]?.url;
  const thumbnail = cleanThumbnail(rawThumbnail);
  const highResThumbnail = cleanThumbnail(rawThumbnail, true);

  return {
    title: item.title?.runs?.[0]?.text || '',
    subtitle: item.subtitle?.runs?.map((r: any) => r.text).join('') || '',
    thumbnail,
    highResThumbnail,
    videoId: item.navigationEndpoint?.watchEndpoint?.videoId,
    browseId: item.navigationEndpoint?.browseEndpoint?.browseId,
    playlistId: item.navigationEndpoint?.watchEndpoint?.playlistId || item.navigationEndpoint?.browseEndpoint?.browseId?.replace(/^VL/, ''),
  };
}

/**
 * Detect generic placeholder avatar URLs (e.g. Saavn's default grey microphone icon)
 * so we never render broken/placeholder circles as real artist portraits.
 */
export function isPlaceholderAvatar(url?: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  return (
    lower.includes('artist-default') ||
    lower.includes('default-music') ||
    lower.includes('default-film') ||
    lower.includes('default_avatar') ||
    lower.includes('placeholder') ||
    lower.endsWith('/default.png') ||
    lower.endsWith('/default.jpg')
  );
}

/**
 * Upscale YouTube / GoogleUserContent thumbnails cleanly without 404s
 * (inspired by Square's Thumbnails upscaler).
 */
export function cleanThumbnail(url?: string, highRes = false): string {
  if (!url || isPlaceholderAvatar(url)) return '';
  let cleaned = url.replace(/^\/\//, 'https://');
  const size = highRes ? 720 : 360;

  if (cleaned.includes('googleusercontent.com')) {
    if (/=w\d+-h\d+/.test(cleaned)) {
      cleaned = cleaned.replace(/=w\d+-h\d+[^=&]*/, `=w${size}-h${size}-p-l90-rj`);
    } else if (/=s\d+/.test(cleaned)) {
      cleaned = cleaned.replace(/=s\d+[^=&]*/, `=s${size}`);
    }
  } else if (cleaned.includes('yt3.ggpht.com')) {
    cleaned = cleaned.replace(/=s\d+[^=&]*/, `=s${size}`);
  } else if (cleaned.includes('i.ytimg.com/vi/') && highRes) {
    // Strip ?sqp= query params when upgrading to sddefault.jpg so signatures never 404
    const videoMatch = cleaned.match(/i\.ytimg\.com\/vi\/([a-zA-Z0-9_-]{11})\//);
    if (videoMatch?.[1]) {
      cleaned = `https://i.ytimg.com/vi/${videoMatch[1]}/sddefault.jpg`;
    }
  }

  return cleaned;
}

export interface ParsedBrowseSection {
  title: string;
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
}

/**
 * Parse `musicCarouselShelfRenderer` sections from YouTube Music `browse`
 * (`FEmusic_charts`, `FEmusic_home`, `FEmusic_new_releases`, and continuations).
 */
export function parseBrowseSections(contents: any[]): ParsedBrowseSection[] {
  const sections: ParsedBrowseSection[] = [];
  if (!Array.isArray(contents)) return sections;

  for (const entry of contents) {
    const carousel = entry?.musicCarouselShelfRenderer;
    if (!carousel) continue;

    const title =
      carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs
        ?.map((r: any) => r.text)
        .join('') || '';

    const tracks: Track[] = [];
    const artists: Artist[] = [];
    const albums: Album[] = [];
    const playlists: Playlist[] = [];

    for (const item of carousel.contents || []) {
      if (item.musicResponsiveListItemRenderer) {
        const parsed = parseMusicItem(item.musicResponsiveListItemRenderer);
        if (!parsed) continue;
        if ('name' in parsed && (parsed as Artist).browseId?.startsWith('UC')) {
          artists.push(parsed as Artist);
        } else if ('title' in parsed && (parsed as Track).videoId) {
          tracks.push(parsed as Track);
        } else if ('title' in parsed && (parsed as Album).browseId?.startsWith('MPRE')) {
          albums.push(parsed as Album);
        }
      } else if (item.musicTwoRowItemRenderer) {
        const twoRow = parseTwoRowItem(item.musicTwoRowItemRenderer);
        if (!twoRow?.title) continue;
        const pageType =
          item.musicTwoRowItemRenderer?.navigationEndpoint?.browseEndpoint
            ?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;

        if (twoRow.videoId) {
          tracks.push({
            id: twoRow.videoId,
            videoId: twoRow.videoId,
            title: twoRow.title,
            artist: twoRow.subtitle || 'Artist',
            thumbnail: twoRow.thumbnail,
            highResThumbnail: twoRow.highResThumbnail || twoRow.thumbnail,
          });
        } else if (pageType === 'MUSIC_PAGE_TYPE_ARTIST' || twoRow.browseId?.startsWith('UC')) {
          artists.push({
            id: twoRow.browseId || '',
            browseId: twoRow.browseId,
            name: twoRow.title,
            thumbnail: twoRow.highResThumbnail || twoRow.thumbnail,
          });
        } else if (
          pageType === 'MUSIC_PAGE_TYPE_ALBUM' ||
          twoRow.browseId?.startsWith('MPRE')
        ) {
          albums.push({
            id: twoRow.browseId || '',
            browseId: twoRow.browseId,
            title: twoRow.title,
            artist: twoRow.subtitle,
            thumbnail: twoRow.highResThumbnail || twoRow.thumbnail,
          });
        } else if (twoRow.playlistId || twoRow.browseId?.startsWith('VL')) {
          const plId = (twoRow.playlistId || twoRow.browseId || '').replace(/^VL/, '');
          playlists.push({
            id: plId,
            playlistId: plId,
            title: twoRow.title,
            author: twoRow.subtitle || 'YouTube Music',
            thumbnail: twoRow.highResThumbnail || twoRow.thumbnail,
          });
        }
      }
    }

    if (tracks.length || artists.length || albums.length || playlists.length) {
      sections.push({ title, tracks, artists, albums, playlists });
    }
  }

  return sections;
}
