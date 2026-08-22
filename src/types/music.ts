export interface Track {
  id: string; // videoId or unique ID
  videoId?: string;
  title: string;
  artist: string;
  artistId?: string;
  album?: string;
  albumId?: string;
  duration?: string;
  durationSec?: number;
  thumbnail?: string;
  highResThumbnail?: string;
  fallbackVideoId?: string;
  localAudioUri?: string;
}

export interface Artist {
  id: string; // browseId
  browseId?: string;
  name: string;
  thumbnail?: string;
  subscribers?: string;
  description?: string;
  bio?: string;
  topSongs?: Track[];
  albums?: Album[];
  singles?: Album[];
  similarArtists?: { name: string; browseId?: string; thumbnail?: string }[];
  listeners?: string;
  playcount?: string;
  tags?: string[];
}

export interface Album {
  id: string; // browseId
  browseId?: string;
  title: string;
  artist?: string;
  artistId?: string;
  thumbnail?: string;
  year?: string;
  trackCount?: number;
  tracks?: Track[];
}

export interface Playlist {
  id: string; // playlistId
  playlistId?: string;
  title: string;
  author?: string;
  description?: string;
  thumbnail?: string;
  trackCount?: number;
  tracks?: Track[];
  isCustom?: boolean;
  createdAt?: number;
}

export interface LyricLine {
  timeMs: number;
  text: string;
}

export interface LyricsData {
  success: boolean;
  trackName?: string;
  artistName?: string;
  plainLyrics?: string;
  syncedLyrics?: LyricLine[];
  rawSynced?: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

export interface SearchResults {
  query?: string;
  filter?: string;
  results: (Track | Artist | Album | Playlist)[];
  continuationToken?: string | null;
}
