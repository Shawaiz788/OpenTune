/**
 * Global Appearance, Glass, Playback & Lyrics Preferences Context
 *
 * Every visual setting produces an immediate, unmistakable live change across
 * the entire app (Dark / Light / Pure Black OLED, 8 Accents, Tinted Surfaces,
 * Sharp / Rounded / Soft corners, Text Scale, Compact Density, Glass Material/Blur/Opacity/Rim,
 * Dock Style, and Player Artwork Style).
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
export type TextSizePreset = 'small' | 'default' | 'large';
export type PlayerCoverStyle = 'rounded' | 'square' | 'vinyl';
export type NavBarStyle = 'floating' | 'compact' | 'classic';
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
    light: '#DC2626',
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
    light: '#059669',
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
  tintedSurfaces: boolean;
  cardCornerStyle: CardCornerStyle;
  textSize: TextSizePreset;
  compactMode: boolean;
  playerCoverStyle: PlayerCoverStyle;
  showAmbientPlayerBackdrop: boolean;
  libraryViewMode: LibraryViewMode;

  // Glass & Chrome
  glassStyle: GlassStyleMode;
  glassIntensity: number; // 0..100
  glassOpacity: number; // 0.15..0.96
  glassSpecularRim: boolean;
  navBarStyle: NavBarStyle;
  floatingNavBar: boolean; // kept in sync with navBarStyle !== 'classic'
  glassOnMiniPlayer: boolean;

  // Playback & Streaming
  sponsorBlockEnabled: boolean;
  autoplayRadio: boolean;
  prefetchNextTrack: boolean;
  playbackSpeed: number;

  // Lyrics
  lyricsFontSize: LyricsFontSize;
  lyricsAlign: LyricsAlignment;
  lyricsAutoScroll: boolean;
  lyricsOffsetMs: number;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  themeMode: 'dark',
  pureBlack: false,
  accentId: 'monochrome',
  tintedSurfaces: false,
  cardCornerStyle: 'rounded',
  textSize: 'default',
  compactMode: false,
  playerCoverStyle: 'rounded',
  showAmbientPlayerBackdrop: true,
  libraryViewMode: 'grid',

  glassStyle: 'frosted',
  glassIntensity: 52,
  glassOpacity: 0.64,
  glassSpecularRim: true,
  navBarStyle: 'floating',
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
  fontScale: number;
  rowPadV: number;
}

const STORAGE_KEY = '@opentune_preferences_v3';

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
        const next: AppPreferences = { ...prev, [key]: value };
        if (key === 'navBarStyle') {
          next.floatingNavBar = value !== 'classic';
        } else if (key === 'floatingNavBar') {
          next.navBarStyle = value ? 'floating' : 'classic';
        }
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
        navBarStyle: DEFAULT_PREFERENCES.navBarStyle,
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

    // Clear, unmistakable contrast between Obsidian Dark (#111116), Pure Black OLED (#000000), and Light (#F2F2F7)
    const background = isDark ? (prefs.pureBlack ? '#000000' : '#111116') : '#F2F2F7';
    const surface = isDark ? (prefs.pureBlack ? '#09090B' : '#191920') : '#FFFFFF';
    const surfaceRaised = isDark ? (prefs.pureBlack ? '#141418' : '#23232C') : '#E5E5EE';
    const surfaceSubtle = isDark
      ? prefs.pureBlack
        ? 'rgba(255, 255, 255, 0.04)'
        : 'rgba(255, 255, 255, 0.055)'
      : 'rgba(21, 22, 26, 0.045)';

    // Optional tinted surfaces subtly tint card containers with user's accent color!
    const useTint = prefs.tintedSurfaces && prefs.accentId !== 'monochrome';
    const cardSurface = useTint
      ? hexToRgba(accent, isDark ? 0.12 : 0.09)
      : isDark
      ? prefs.pureBlack
        ? '#0B0B0E'
        : '#1A1A22'
      : '#FFFFFF';

    const groupSurface = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(21, 22, 26, 0.04)';

    const border = useTint
      ? hexToRgba(accent, isDark ? 0.28 : 0.24)
      : isDark
      ? prefs.pureBlack
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(255, 255, 255, 0.09)'
      : 'rgba(21, 22, 26, 0.09)';

    // Unclamped glass alpha so Film Opacity slider creates an instant visible shift!
    const rawAlpha = Math.max(0.14, Math.min(0.96, prefs.glassOpacity));
    const effectiveAlpha =
      prefs.glassStyle === 'solid'
        ? 0.98
        : prefs.glassStyle === 'translucent'
        ? Math.max(0.12, rawAlpha * 0.72)
        : rawAlpha;

    const glassBg = isDark
      ? `rgba(20, 20, 26, ${effectiveAlpha.toFixed(2)})`
      : `rgba(252, 252, 255, ${Math.min(0.97, effectiveAlpha + 0.06).toFixed(2)})`;
    const glassStrongBg = isDark
      ? `rgba(26, 26, 34, ${Math.min(0.98, effectiveAlpha + 0.06).toFixed(2)})`
      : `rgba(255, 255, 255, ${Math.min(0.98, effectiveAlpha + 0.08).toFixed(2)})`;

    // Dramatic corner radius steps so Sharp / Rounded / Soft transforms the whole UI!
    const cardRadius =
      prefs.cardCornerStyle === 'sharp' ? 4 : prefs.cardCornerStyle === 'soft' ? 28 : 16;
    const tileRadius =
      prefs.cardCornerStyle === 'sharp' ? 4 : prefs.cardCornerStyle === 'soft' ? 22 : 13;

    const fontScale =
      prefs.textSize === 'small' ? 0.88 : prefs.textSize === 'large' ? 1.13 : 1.0;

    const rowPadV = prefs.compactMode ? 6 : 11;

    return {
      isDark,
      background,
      surface,
      surfaceRaised,
      surfaceSubtle,
      cardSurface,
      groupSurface,
      text: isDark ? '#F7F8FA' : '#141519',
      textSecondary: isDark ? 'rgba(247, 248, 250, 0.66)' : 'rgba(20, 21, 25, 0.62)',
      textSubdued: isDark ? 'rgba(247, 248, 250, 0.42)' : 'rgba(20, 21, 25, 0.44)',
      border,
      divider: isDark ? 'rgba(247, 248, 250, 0.08)' : 'rgba(20, 21, 25, 0.08)',
      accent,
      onAccent,
      accentSoft: hexToRgba(accent, isDark ? 0.18 : 0.14),
      accentBorder: hexToRgba(accent, isDark ? 0.44 : 0.34),
      glassBg,
      glassStrongBg,
      glassBorder: prefs.glassSpecularRim
        ? isDark
          ? 'rgba(255, 255, 255, 0.22)'
          : 'rgba(20, 21, 25, 0.14)'
        : 'transparent',
      glassRim: prefs.glassSpecularRim
        ? isDark
          ? 'rgba(255, 255, 255, 0.38)'
          : 'rgba(255, 255, 255, 0.95)'
        : 'transparent',
      chipBg: isDark ? 'rgba(247, 248, 250, 0.09)' : 'rgba(20, 21, 25, 0.07)',
      chipActiveBg: accent,
      chipActiveText: onAccent,
      heart: '#FF4D6D',
      error: '#EF4444',
      success: '#22C55E',
      cardRadius,
      tileRadius,
      fontScale,
      rowPadV,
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
