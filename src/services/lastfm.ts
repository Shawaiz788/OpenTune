/**
 * Last.fm API Service - Artist bios, tags, similar artists, track info
 */
const API_KEY = '0867bcb6f36c879398969db682a7b69b';

export class LastFMService {
  private static baseURL = 'https://ws.audioscrobbler.com/2.0/';

  static async getArtistInfo(artist: string) {
    if (!artist) return null;
    try {
      const url = `${this.baseURL}?method=artist.getinfo&artist=${encodeURIComponent(artist)}&api_key=${API_KEY}&format=json`;
      const response = await fetch(url);
      const data = await response.json();
      if (data?.error) return null;

      const a = data?.artist;
      return {
        name: a?.name,
        bio: a?.bio?.summary?.replace(/<[^>]*>/g, '')?.replace(/Read more on Last\.fm.*/, '')?.trim(),
        tags: a?.tags?.tag?.map((t: any) => t.name) || [],
        similar: a?.similar?.artist?.map((s: any) => ({
          name: s.name,
          image: s.image?.find((i: any) => i.size === 'large')?.['#text'],
        })) || [],
        listeners: a?.stats?.listeners,
        playcount: a?.stats?.playcount,
        image: a?.image?.find((i: any) => i.size === 'extralarge' || i.size === 'large')?.['#text'],
      };
    } catch {
      return null;
    }
  }

  static async getSimilarTracks(title: string, artist: string, limit = 5) {
    if (!title || !artist) return [];
    try {
      const url = `${this.baseURL}?method=track.getsimilar&artist=${encodeURIComponent(artist)}&track=${encodeURIComponent(title)}&api_key=${API_KEY}&limit=${limit}&format=json`;
      const response = await fetch(url);
      const data = await response.json();
      if (data?.error) return [];

      return (data?.similartracks?.track || [])
        .map((t: any) => ({
          title: t.name,
          artist: t?.artist?.name,
          duration: t.duration,
          image: t.image?.find((i: any) => i.size === 'large')?.['#text'],
        }))
        .filter((t: any) => t.title && t.artist);
    } catch {
      return [];
    }
  }
}
