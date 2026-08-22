/**
 * YouTube Search & Suggestions Service
 */
export class YouTubeSearchService {
  private static suggestionsURL = 'https://suggestqueries-clients6.youtube.com/complete/search';

  static async getSuggestions(query: string): Promise<string[]> {
    if (!query || query.trim() === '') return [];
    try {
      const url = `${this.suggestionsURL}?ds=yt&client=youtube&q=${encodeURIComponent(query.normalize('NFC'))}`;
      const response = await fetch(url);
      const text = await response.text();
      const start = text.indexOf('(');
      const end = text.lastIndexOf(')');
      if (start === -1 || end === -1) return [];
      const json = JSON.parse(text.slice(start + 1, end));
      return (json[1] || []).map((item: any) => (Array.isArray(item) ? item[0] : item)).slice(0, 10);
    } catch {
      return [];
    }
  }
}
