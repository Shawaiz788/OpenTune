/**
 * Global Appearance, Glass, Playback & Lyrics Preferences Context
 *
 * Inspired by Square's deep customization suite (https://github.com/Lelonio/Square):
 * - Neutral ground rule: flat obsidian (#0A0A0C), Pure Black OLED (#000000), or soft paper Light (#F1F1F5)
 * - Monochrome-first accent with 8 curated optional swatches (no forced purple)
 * - Live Glass material controls, card radius, density, lyrics layout & sync offset,
 *   SponsorBlock, prefetching, autoplay, playback rate, and sleep timer
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentId =
  | 'monochrome'
  | 'coral'
  | 'amber'
  | 'emerald'
  | 'cyan'
  | 'cobalt'
  | 'rose'
  | 'silver';
export type GlassStyleMode = 'frosted' | 'translucent' | 'solid';
export type CardCornerStyle = 'sharp' | 'rounded' | 'soft';
export type LyricsFontSize = 'compact' | 'standard' | 'large';
export type LyricsAlignment = 'left' | 'center';
export type LibraryViewMode = 'grid' | 'list';

export interface AccentPreset {
  id: AccentId;
  label: string;
  dark: string;
  light: string;
  onAccentDark: string;
  onAccentLight: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'monochrome',
    label: 'Monochrome',
    dark: '#F7F8FA',
    light: '#15161A',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'coral',
    label: 'Coral',
    dark: '#FF6B6B',
    light: '#E03E3E',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'amber',
    label: 'Amber',
    dark: '#F5B041',
    light: '#C87D0A',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    dark: '#34D399',
    light: '#0D9668',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'cyan',
    label: 'Ocean',
    dark: '#38BDF8',
    light: '#0284C7',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'cobalt',
    label: 'Cobalt',
    dark: '#60A5FA',
    light: '#2563EB',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'rose',
    label: 'Rose',
    dark: '#FB7185',
    light: '#E11D48',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
  {
    id: 'silver',
    label: 'Titanium',
    dark: '#C4C7CE',
    light: '#4B5563',
    onAccentDark: '#0A0A0C',
    onAccentLight: '#FFFFFF',
  },
];

export interface AppPreferences {
  // Appearance
  themeMode: ThemeMode;
  pureBlack: boolean;
  accentId: AccentId;
  cardCornerStyle: CardCornerStyle;
  compactMode: boolean;
  showAmbientPlayerBackdrop: boolean;
  libraryViewMode: LibraryViewMode;

  // Glass & Chrome
  glassStyle: GlassStyleMode;
  glassIntensity: number; // 10..80
  glassOpacity: number; // 0.35..0.95
  glassSpecularRim: boolean;
  floatingNavBar: boolean;
  glassOnMiniPlayer: boolean;

  // Playback & Streaming
  sponsorBlockEnabled: boolean;
  autoplayRadio: boolean;
  prefetchNextTrack: boolean;
  playbackSpeed: number; // 0.75 | 1 | 1.25 | 1.5

  // Lyrics
  lyricsFontSize: LyricsFontSize;
  lyricsAlign: LyricsAlignment;
  lyricsAutoScroll: boolean;
  lyricsOffsetMs: number; // -2000..2000
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  themeMode: 'dark',
  pureBlack: false,
  accentId: 'monochrome',
  cardCornerStyle: 'rounded',
  compactMode: false,
  showAmbientPlayerBackdrop: true,
  libraryViewMode: 'grid',

  glassStyle: 'frosted',
  glassIntensity: 48,
  glassOpacity: 0.78,
  glassSpecularRim: true,
  floatingNavBar: true,
  glassOnMiniPlayer: true,

  sponsorBlockEnabled: true,
  autoplayRadio: true,
  prefetchNextTrack: true,
  playbackSpeed: 1.0,

  lyricsFontSize: 'standard',
  lyricsAlign: 'left',
  lyricsAutoScroll: true,
  lyricsOffsetMs: 0,
};

export interface DynamicTheme {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceSubtle: string;
  cardSurface: string;
  groupSurface: string;
  text: string;
  textSecondary: string;
  textSubdued: string;
  border: string;
  divider: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentBorder: string;
  glassBg: string;
  glassStrongBg: string;
  glassBorder: string;
  glassRim: string;
  chipBg: string;
  chipActiveBg: string;
  chipActiveText: string;
  heart: string;
  error: string;
  success: string;
  cardRadius: number;
  tileRadius: number;
}

const STORAGE_KEY = '@opentune_preferences_v2';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 255;
  const g = parseInt(clean.slice(2, 4), 16) || 255;
  const b = parseInt(clean.slice(4, 6), 16) || 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface PreferencesContextType {
  prefs: AppPreferences;
  theme: DynamicTheme;
  updatePref: <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => void;
  resetGlassPrefs: () => void;
  resetAllPrefs: () => void;
}

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          setPrefs((prev) => ({ ...prev, ...parsed }));
        }
      })
      .catch(() => {});
  }, []);

  const persist = useCallback((next: AppPreferences) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const updatePref = useCallback(
    <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => {
      setPrefs((prev) => {
        const next = { ...prev, [key]: value };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetGlassPrefs = useCallback(() => {
    setPrefs((prev) => {
      const next: AppPreferences = {
        ...prev,
        glassStyle: DEFAULT_PREFERENCES.glassStyle,
        glassIntensity: DEFAULT_PREFERENCES.glassIntensity,
        glassOpacity: DEFAULT_PREFERENCES.glassOpacity,
        glassSpecularRim: DEFAULT_PREFERENCES.glassSpecularRim,
        floatingNavBar: DEFAULT_PREFERENCES.floatingNavBar,
        glassOnMiniPlayer: DEFAULT_PREFERENCES.glassOnMiniPlayer,
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const resetAllPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFERENCES);
    persist(DEFAULT_PREFERENCES);
  }, [persist]);

  const theme = useMemo<DynamicTheme>(() => {
    const isDark =
      prefs.themeMode === 'system' ? systemScheme !== 'light' : prefs.themeMode === 'dark';

    const preset =
      ACCENT_PRESETS.find((p) => p.id === prefs.accentId) || ACCENT_PRESETS[0];

    const accent = isDark ? preset.dark : preset.light;
    const onAccent = isDark ? preset.onAccentDark : preset.onAccentLight;

    const background = isDark ? (prefs.pureBlack ? '#000000' : '#0A0A0C') : '#F1F1F5';
    const surface = isDark ? (prefs.pureBlack ? '#0D0D10' : '#131317') : '#FFFFFF';
    const surfaceRaised = isDark ? '#1B1B20' : '#E7E7EE';
    const surfaceSubtle = isDark ? 'rgba(247, 248, 250, 0.045)' : 'rgba(21, 22, 26, 0.04)';
    const cardSurface = isDark ? 'rgba(247, 248, 250, 0.07)' : 'rgba(21, 22, 26, 0.06)';
    const groupSurface = isDark ? 'rgba(247, 248, 250, 0.045)' : 'rgba(21, 22, 26, 0.038)';

    const glassAlpha =
      prefs.glassStyle === 'solid'
        ? 0.96
        : prefs.glassStyle === 'translucent'
        ? Math.min(0.88, prefs.glassOpacity)
        : Math.min(0.86, prefs.glassOpacity);

    const glassBg = isDark
      ? `rgba(22, 22, 26, ${glassAlpha})`
      : `rgba(248, 248, 251, ${Math.min(0.95, glassAlpha + 0.08)})`;
    const glassStrongBg = isDark
      ? `rgba(30, 30, 36, ${Math.min(0.96, glassAlpha + 0.06)})`
      : `rgba(255, 255, 255, ${Math.min(0.97, glassAlpha + 0.1)})`;

    const cardRadius =
      prefs.cardCornerStyle === 'sharp' ? 8 : prefs.cardCornerStyle === 'soft' ? 24 : 18;
    const tileRadius =
      prefs.cardCornerStyle === 'sharp' ? 6 : prefs.cardCornerStyle === 'soft' ? 20 : 14;

    return {
      isDark,
      background,
      surface,
      surfaceRaised,
      surfaceSubtle,
      cardSurface,
      groupSurface,
      text: isDark ? '#F7F8FA' : '#15161A',
      textSecondary: isDark ? 'rgba(247, 248, 250, 0.64)' : 'rgba(21, 22, 26, 0.62)',
      textSubdued: isDark ? 'rgba(247, 248, 250, 0.42)' : 'rgba(21, 22, 26, 0.42)',
      border: isDark ? 'rgba(247, 248, 250, 0.09)' : 'rgba(21, 22, 26, 0.09)',
      divider: isDark ? 'rgba(247, 248, 250, 0.07)' : 'rgba(21, 22, 26, 0.07)',
      accent,
      onAccent,
      accentSoft: hexToRgba(accent, isDark ? 0.15 : 0.12),
      accentBorder: hexToRgba(accent, isDark ? 0.34 : 0.28),
      glassBg,
      glassStrongBg,
      glassBorder: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(21, 22, 26, 0.10)',
      glassRim: prefs.glassSpecularRim
        ? isDark
          ? 'rgba(255, 255, 255, 0.22)'
          : 'rgba(255, 255, 255, 0.85)'
        : 'transparent',
      chipBg: isDark ? 'rgba(247, 248, 250, 0.08)' : 'rgba(21, 22, 26, 0.065)',
      chipActiveBg: accent,
      chipActiveText: onAccent,
      heart: '#FF4D6D',
      error: '#EF4444',
      success: '#22C55E',
      cardRadius,
      tileRadius,
    };
  }, [prefs, systemScheme]);

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        theme,
        updatePref,
        resetGlassPrefs,
        resetAllPrefs,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
};
