/**
 * Adaptive Audio Quality & Bandwidth Watchdog
 *
 * Clean-room TypeScript implementation inspired by Square's BandwidthWatch
 * (https://github.com/Lelonio/Square):
 * - Measures real load latency and mid-track stalls rather than trusting OS estimates.
 * - Immediately steps quality down on stall or slow load (>= 6000ms).
 * - Requires 4 consecutive fast, stall-free tracks before stepping back up to prevent oscillation.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AudioQualityPreference = 'auto' | 'high' | 'medium' | 'low';
export type EffectiveQualityTier = 'high' | 'medium' | 'low';

const QUALITY_STORAGE_KEY = '@opentune_audio_quality';
const SLOW_LOAD_MS = 6000;
const GOOD_TRACKS_BEFORE_RISING = 4;

class BandwidthWatchService {
  private preference: AudioQualityPreference = 'auto';
  private adaptiveTier: EffectiveQualityTier = 'high';
  private consecutiveGoodTracks = 0;
  private initialized = false;
  private listeners: Set<(pref: AudioQualityPreference, effective: EffectiveQualityTier) => void> =
    new Set();

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    try {
      const saved = await AsyncStorage.getItem(QUALITY_STORAGE_KEY);
      if (saved === 'auto' || saved === 'high' || saved === 'medium' || saved === 'low') {
        this.preference = saved;
      }
    } catch {
      // ignore
    }
  }

  getPreference(): AudioQualityPreference {
    return this.preference;
  }

  getEffectiveTier(): EffectiveQualityTier {
    if (this.preference !== 'auto') {
      return this.preference;
    }
    return this.adaptiveTier;
  }

  async setPreference(pref: AudioQualityPreference): Promise<void> {
    this.preference = pref;
    if (pref === 'auto') {
      this.adaptiveTier = 'high';
      this.consecutiveGoodTracks = 0;
    }
    this.notify();
    try {
      await AsyncStorage.setItem(QUALITY_STORAGE_KEY, pref);
    } catch {
      // ignore
    }
  }

  /**
   * Called when a track begins playing smoothly.
   */
  recordTrackStart(loadTimeMs: number, hadStall = false): void {
    if (this.preference !== 'auto') return;

    if (hadStall || loadTimeMs >= SLOW_LOAD_MS) {
      this.stepDown();
    } else {
      this.consecutiveGoodTracks += 1;
      if (this.consecutiveGoodTracks >= GOOD_TRACKS_BEFORE_RISING) {
        this.stepUp();
      }
    }
  }

  /**
   * Called whenever a mid-track rebuffer stall or stream timeout occurs.
   */
  recordStall(): void {
    if (this.preference !== 'auto') return;
    this.stepDown();
  }

  subscribe(
    listener: (pref: AudioQualityPreference, effective: EffectiveQualityTier) => void
  ): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private stepDown(): void {
    this.consecutiveGoodTracks = 0;
    const prev = this.adaptiveTier;
    if (this.adaptiveTier === 'high') this.adaptiveTier = 'medium';
    else if (this.adaptiveTier === 'medium') this.adaptiveTier = 'low';
    if (prev !== this.adaptiveTier) {
      this.notify();
    }
  }

  private stepUp(): void {
    this.consecutiveGoodTracks = 0;
    const prev = this.adaptiveTier;
    if (this.adaptiveTier === 'low') this.adaptiveTier = 'medium';
    else if (this.adaptiveTier === 'medium') this.adaptiveTier = 'high';
    if (prev !== this.adaptiveTier) {
      this.notify();
    }
  }

  private notify(): void {
    const eff = this.getEffectiveTier();
    for (const listener of this.listeners) {
      try {
        listener(this.preference, eff);
      } catch {
        // ignore
      }
    }
  }
}

export const BandwidthWatch = new BandwidthWatchService();
