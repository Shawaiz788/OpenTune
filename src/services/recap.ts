/**
 * Local Listening Recap & Audible-Time Tracker
 *
 * Clean-room TypeScript implementation inspired by Square's ListeningHistory / ListeningSampler:
 * Tracks real listening minutes, play counts, top tracks, and top artists per calendar month.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Track } from '../types/music';

const RECAP_KEY = '@opentune_listening_recap_v1';

export interface RecapEntry {
  track: Track;
  plays: number;
  listenedMs: number;
}

export interface MonthlyRecap {
  monthKey: string; // YYYY-MM
  totalListenedMs: number;
  totalPlays: number;
  tracks: Record<string, RecapEntry>;
  artists: Record<string, { name: string; plays: number; listenedMs: number }>;
}

function getCurrentMonthKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

class ListeningRecapService {
  private cache: Record<string, MonthlyRecap> | null = null;

  private async load(): Promise<Record<string, MonthlyRecap>> {
    if (this.cache) return this.cache;
    try {
      const raw = await AsyncStorage.getItem(RECAP_KEY);
      this.cache = raw ? JSON.parse(raw) : {};
      return this.cache!;
    } catch {
      this.cache = {};
      return this.cache;
    }
  }

  private async save(): Promise<void> {
    if (!this.cache) return;
    try {
      await AsyncStorage.setItem(RECAP_KEY, JSON.stringify(this.cache));
    } catch {
      // ignore
    }
  }

  async recordPlay(track: Track, listenedMs: number): Promise<void> {
    if (!track?.id || listenedMs < 5000) return;
    const store = await this.load();
    const key = getCurrentMonthKey();

    if (!store[key]) {
      store[key] = {
        monthKey: key,
        totalListenedMs: 0,
        totalPlays: 0,
        tracks: {},
        artists: {},
      };
    }

    const month = store[key];
    month.totalListenedMs += listenedMs;
    month.totalPlays += 1;

    const existing = month.tracks[track.id];
    if (existing) {
      existing.plays += 1;
      existing.listenedMs += listenedMs;
    } else {
      month.tracks[track.id] = {
        track,
        plays: 1,
        listenedMs,
      };
    }

    const artistName = (track.artist || 'Unknown Artist').split(',')[0].trim();
    const artistKey = artistName.toLowerCase();
    const existingArtist = month.artists[artistKey];
    if (existingArtist) {
      existingArtist.plays += 1;
      existingArtist.listenedMs += listenedMs;
    } else {
      month.artists[artistKey] = {
        name: artistName,
        plays: 1,
        listenedMs,
      };
    }

    await this.save();
  }

  async getCurrentMonthSummary(): Promise<{
    monthLabel: string;
    totalMinutes: number;
    totalPlays: number;
    topTracks: RecapEntry[];
    topArtists: { name: string; plays: number; minutes: number }[];
  }> {
    const store = await this.load();
    const key = getCurrentMonthKey();
    const month = store[key];
    const now = new Date();
    const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    if (!month) {
      return {
        monthLabel,
        totalMinutes: 0,
        totalPlays: 0,
        topTracks: [],
        topArtists: [],
      };
    }

    const topTracks = Object.values(month.tracks)
      .sort((a, b) => b.plays - a.plays || b.listenedMs - a.listenedMs)
      .slice(0, 5);

    const topArtists = Object.values(month.artists)
      .sort((a, b) => b.plays - a.plays || b.listenedMs - a.listenedMs)
      .slice(0, 5)
      .map((a) => ({
        name: a.name,
        plays: a.plays,
        minutes: Math.max(1, Math.round(a.listenedMs / 60_000)),
      }));

    return {
      monthLabel,
      totalMinutes: Math.round(month.totalListenedMs / 60_000),
      totalPlays: month.totalPlays,
      topTracks,
      topArtists,
    };
  }
}

export const ListeningRecap = new ListeningRecapService();
