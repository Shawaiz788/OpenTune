/**
 * High-Performance Two-Tier Cache Service
 * Layer 1: Synchronous 0ms in-memory LRU cache
 * Layer 2: Persistent AsyncStorage for cross-session longevity
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StreamInfo } from './streaming';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const STORAGE_PREFIX = '@opentune_cache_';
const DEFAULT_TTL = 1000 * 60 * 60 * 24; // 24 hours default TTL

class CacheService {
  private memCache: Map<string, CacheEntry<any>> = new Map();
  private maxMemEntries = 200;

  constructor() {
    // Periodically prune expired memory entries
    setInterval(() => this.pruneMemory(), 1000 * 60 * 10);
  }

  private pruneMemory() {
    const now = Date.now();
    for (const [key, entry] of this.memCache.entries()) {
      if (entry.expiresAt <= now) {
        this.memCache.delete(key);
      }
    }
  }

  /**
   * Synchronous 0ms read from in-memory cache
   */
  getSync<T>(key: string): T | null {
    const entry = this.memCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.memCache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  /**
   * Asynchronous read: checks memory first, then AsyncStorage
   */
  async get<T>(key: string): Promise<T | null> {
    const syncVal = this.getSync<T>(key);
    if (syncVal !== null) return syncVal;

    try {
      const raw = await AsyncStorage.getItem(STORAGE_PREFIX + key);
      if (!raw) return null;
      const entry: CacheEntry<T> = JSON.parse(raw);
      if (entry.expiresAt <= Date.now()) {
        AsyncStorage.removeItem(STORAGE_PREFIX + key).catch(() => {});
        return null;
      }
      // Populate memory cache for future 0ms reads
      this.memCache.set(key, entry);
      return entry.value;
    } catch {
      return null;
    }
  }

  /**
   * Store in both memory and AsyncStorage
   */
  async set<T>(key: string, value: T, ttlMs: number = DEFAULT_TTL): Promise<void> {
    const entry: CacheEntry<T> = {
      value,
      expiresAt: Date.now() + ttlMs,
    };

    // Ensure memory cache size bounded
    if (this.memCache.size >= this.maxMemEntries) {
      const firstKey = this.memCache.keys().next().value;
      if (firstKey) this.memCache.delete(firstKey);
    }
    this.memCache.set(key, entry);

    try {
      await AsyncStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // Ignore storage write failures
    }
  }

  /**
   * Audio Stream Cache Helpers
   */
  getStreamSync(id: string): StreamInfo | null {
    if (!id) return null;
    return this.getSync<StreamInfo>(`stream_${id}`);
  }

  async getStream(id: string): Promise<StreamInfo | null> {
    if (!id) return null;
    return this.get<StreamInfo>(`stream_${id}`);
  }

  async setStream(id: string, stream: StreamInfo): Promise<void> {
    if (!id || !stream) return;
    // Cache stream URLs for 24 hours
    await this.set(`stream_${id}`, stream, 1000 * 60 * 60 * 24);
  }

  /**
   * Lyrics Cache Helpers
   */
  async getLyrics(key: string): Promise<any | null> {
    if (!key) return null;
    return this.get(`lyrics_${key}`);
  }

  async setLyrics(key: string, data: any): Promise<void> {
    if (!key || !data) return;
    await this.set(`lyrics_${key}`, data, 1000 * 60 * 60 * 48); // 48h
  }

  /**
   * Clear all cached data
   */
  async clear(): Promise<void> {
    this.memCache.clear();
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter((k) => k.startsWith(STORAGE_PREFIX));
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }
    } catch {
      // Ignore
    }
  }
}

export const ApiCache = new CacheService();
