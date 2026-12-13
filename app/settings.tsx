/**
 * Full-Fledged Multi-Page Settings Hub (Inspired by Square's Settings Architecture)
 *
 * Structure:
 * - Index Hub: Profile/Overview card + 2-column 24px tile grid (Appearance, Glass & Chrome,
 *   Playback, Lyrics, Storage & Downloads, About & Credits)
 * - Appearance Subpage: Theme (Dark / Light / System), Pure Black OLED, 8 Accent Swatches,
 *   Card Corner Radius, Compact Density, Ambient Player Backdrop
 * - Glass & Chrome Subpage: Live interactive Preview Stage (mini-player + tab capsule over
 *   colorful gradient canvas) + Glass Style, Blur Intensity, Film Opacity, Specular Rim,
 *   Floating Dock toggle, Reset Glass
 * - Playback Subpage: Audio Quality (Auto/High/Medium/Low + live BandwidthWatch status),
 *   Playback Speed, Sleep Timer, SponsorBlock, Next-Track Prefetch, Endless Radio Autoplay
 * - Lyrics Subpage: Font Size, Text Alignment, Auto-Scroll, Sync Offset Slider (-2s .. +2s)
 * - Storage & Downloads Subpage: Segmented Storage Breakdown bar, Clear Cache, Remove All Downloads
 * - About & Credits Subpage: Version, Engine overview, full Square (Lelonio/Square) attribution
 */
import React, { useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  ExternalLink,
  HardDrive,
  Heart,
  HeartHandshake,
  Home,
  Info,
  Layers,
  Library,
  Mic2,
  Palette,
  Play,
  RotateCcw,
  Search,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import {
  ACCENT_PRESETS,
  CardCornerStyle,
  GlassStyleMode,
  LyricsAlignment,
  LyricsFontSize,
  ThemeMode,
  usePreferences,
} from '../src/context/PreferencesContext';
import { useAudioPlayer } from '../src/context/AudioPlayerContext';
import { useLibrary } from '../src/context/LibraryContext';
import { useDownload } from '../src/context/DownloadContext';
import { AudioQualityPreference } from '../src/services/bandwidth-watch';
import { ApiCache } from '../src/services/cache';
import { DownloadService } from '../src/services/download';
import { GlassSurface } from '../src/components/common/GlassSurface';
import { ScalePressable } from '../src/components/common/ScalePressable';

type SettingsPage =
  | 'index'
  | 'appearance'
  | 'glass'
  | 'playback'
  | 'lyrics'
  | 'storage'
  | 'about';

const PAGE_TITLES: Record<SettingsPage, string> = {
  index: 'Settings',
  appearance: 'Appearance',
  glass: 'Glass & Chrome',
  playback: 'Playback',
  lyrics: 'Lyrics',
  storage: 'Downloads & Storage',
  about: 'About & Credits',
};

export default function SettingsScreen() {
  const router = useRouter();
  const { prefs, theme, updatePref, resetGlassPrefs, resetAllPrefs } = usePreferences();
  const {
    audioQuality,
    effectiveQuality,
    setAudioQuality,
    sleepTimerMinutes,
    setSleepTimer,
    streamBadge,
  } = useAudioPlayer();
  const { likedTracks, customPlaylists } = useLibrary();
  const { downloadedTracks, refreshDownloads } = useDownload();

  const [page, setPage] = useState<SettingsPage>('index');
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  const handleBack = () => {
    if (page === 'index') {
      router.back();
    } else {
      setPage('index');
    }
  };

  const handleClearCache = async () => {
    await ApiCache.clear();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCacheMessage('Stream, search & lyrics cache cleared');
    setTimeout(() => setCacheMessage(null), 2600);
  };

  const handleRemoveAllDownloads = () => {
    Alert.alert(
      'Remove all downloads?',
      `This will delete ${downloadedTracks.length} offline track${
        downloadedTracks.length === 1 ? '' : 's'
      } from your device.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            await DownloadService.clearAllDownloads();
            await refreshDownloads();
          },
        },
      ]
    );
  };

  const totalDownloadBytes = downloadedTracks.reduce(
    (sum, t) => sum + (t.fileSizeBytes || 4_200_000),
    0
  );
  const downloadMb = (totalDownloadBytes / (1024 * 1024)).toFixed(1);

  const renderSegmentedRow = <T extends string | number>(
    options: { value: T; label: string }[],
    current: T,
    onSelect: (v: T) => void
  ) => (
    <View
      style={[
        styles.segmentedWrap,
        { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === current;
        return (
          <TouchableOpacity
            key={String(opt.value)}
            style={[
              styles.segmentedBtn,
              active && { backgroundColor: theme.accent },
            ]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelect(opt.value);
            }}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentedLabel,
                { color: active ? theme.onAccent : theme.textSecondary },
                active && { fontWeight: '700' },
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderToggleRow = (
    title: string,
    subtitle: string,
    value: boolean,
    onChange: (v: boolean) => void,
    isFirst = false
  ) => (
    <View
      style={[
        styles.settingRow,
        !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
      ]}
    >
      <View style={styles.rowTextWrap}>
        <Text style={[styles.rowTitle, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          Haptics.selectionAsync().catch(() => {});
          onChange(v);
        }}
        trackColor={{
          false: theme.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)',
          true: theme.accent,
        }}
        thumbColor={value ? theme.onAccent : '#FFFFFF'}
      />
    </View>
  );

  const renderIndexHub = () => {
    const tiles: {
      id: SettingsPage;
      title: string;
      meta: string;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'appearance',
        title: 'Appearance',
        meta: `${
          prefs.pureBlack && theme.isDark
            ? 'Pure Black'
            : prefs.themeMode.charAt(0).toUpperCase() + prefs.themeMode.slice(1)
        } · ${ACCENT_PRESETS.find((a) => a.id === prefs.accentId)?.label || 'Monochrome'}`,
        icon: <Palette size={22} color={theme.accent} />,
      },
      {
        id: 'glass',
        title: 'Glass & Chrome',
        meta: `${prefs.glassStyle.charAt(0).toUpperCase() + prefs.glassStyle.slice(1)} · ${
          prefs.floatingNavBar ? 'Floating' : 'Classic'
        }`,
        icon: <Layers size={22} color={theme.accent} />,
      },
      {
        id: 'playback',
        title: 'Playback',
        meta: `${audioQuality.toUpperCase()} · ${prefs.playbackSpeed}x${
          sleepTimerMinutes > 0 ? ` · ${sleepTimerMinutes}m` : ''
        }`,
        icon: <Sliders size={22} color={theme.accent} />,
      },
      {
        id: 'lyrics',
        title: 'Lyrics',
        meta: `${prefs.lyricsFontSize} · ${prefs.lyricsAlign}`,
        icon: <Mic2 size={22} color={theme.accent} />,
      },
      {
        id: 'storage',
        title: 'Storage',
        meta: `${downloadedTracks.length} offline · ${downloadMb} MB`,
        icon: <HardDrive size={22} color={theme.accent} />,
      },
      {
        id: 'about',
        title: 'About & Credits',
        meta: 'OpenTune v1.1 · Credits',
        icon: <Info size={22} color={theme.accent} />,
      },
    ];

    return (
      <>
        {/* Top Library Overview Card (Square-style Account/Status Card) */}
        <View
          style={[
            styles.profileCard,
            { backgroundColor: theme.cardSurface, borderColor: theme.border },
          ]}
        >
          <View style={[styles.profileAvatar, { backgroundColor: theme.accentSoft }]}>
            <Disc3 size={28} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.text }]}>OpenTune Studio</Text>
            <Text style={[styles.profileMeta, { color: theme.textSecondary }]}>
              {likedTracks.length} liked · {customPlaylists.length} playlists ·{' '}
              {downloadedTracks.length} offline
            </Text>
          </View>
          <View style={[styles.enginePill, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.enginePillText, { color: theme.accent }]}>{streamBadge}</Text>
          </View>
        </View>

        {/* 2-Column Rounded 24px Tile Grid (Square Settings Index) */}
        <View style={styles.tileGrid}>
          {tiles.map((tile) => (
            <ScalePressable
              key={tile.id}
              style={[
                styles.hubTile,
                { backgroundColor: theme.cardSurface, borderColor: theme.border },
              ]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setPage(tile.id);
              }}
              scaleTo={0.96}
            >
              <View style={styles.hubTileTop}>
                <View style={[styles.tileIconBadge, { backgroundColor: theme.accentSoft }]}>
                  {tile.icon}
                </View>
                <ChevronRight size={16} color={theme.textSubdued} />
              </View>
              <View>
                <Text style={[styles.hubTileTitle, { color: theme.text }]}>{tile.title}</Text>
                <Text
                  style={[styles.hubTileMeta, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {tile.meta}
                </Text>
              </View>
            </ScalePressable>
          ))}
        </View>

        <Text style={[styles.footerNote, { color: theme.textSubdued }]}>
          OpenTune 1.1 · Streaming & UI inspired by Square
        </Text>
      </>
    );
  };

  const renderAppearancePage = () => (
    <>
      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>THEME</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 10 }]}>
            Color Mode
          </Text>
          {renderSegmentedRow<ThemeMode>(
            [
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
              { value: 'system', label: 'System' },
            ],
            prefs.themeMode,
            (v) => updatePref('themeMode', v)
          )}
        </View>

        {renderToggleRow(
          'Pure Black (OLED)',
          'Use true #000000 ground in dark mode instead of obsidian #0A0A0C.',
          prefs.pureBlack,
          (v) => updatePref('pureBlack', v)
        )}
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>ACCENT COLOR</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 14 }]}>
            Monochrome keeps all chrome neutral so album covers remain the focus.
          </Text>
          <View style={styles.swatchGrid}>
            {ACCENT_PRESETS.map((preset) => {
              const selected = prefs.accentId === preset.id;
              const swatchColor = theme.isDark ? preset.dark : preset.light;
              return (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.swatchItem}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    updatePref('accentId', preset.id);
                  }}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.swatchOuter,
                      selected && { borderColor: theme.text, borderWidth: 2 },
                    ]}
                  >
                    <View style={[styles.swatchCircle, { backgroundColor: swatchColor }]}>
                      {selected && (
                        <Check
                          size={15}
                          color={theme.isDark ? preset.onAccentDark : preset.onAccentLight}
                          strokeWidth={3}
                        />
                      )}
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.swatchLabel,
                      { color: selected ? theme.text : theme.textSecondary },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>LAYOUT & CORNERS</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 10 }]}>
            Artwork & Card Corners
          </Text>
          {renderSegmentedRow<CardCornerStyle>(
            [
              { value: 'sharp', label: 'Sharp' },
              { value: 'rounded', label: 'Rounded' },
              { value: 'soft', label: 'Soft' },
            ],
            prefs.cardCornerStyle,
            (v) => updatePref('cardCornerStyle', v)
          )}
        </View>

        {renderToggleRow(
          'Compact Density',
          'Fit more tracks and playlists on screen with tighter vertical padding.',
          prefs.compactMode,
          (v) => updatePref('compactMode', v)
        )}

        {renderToggleRow(
          'Ambient Player Backdrop',
          'Show blurred album artwork color behind the full-screen player.',
          prefs.showAmbientPlayerBackdrop,
          (v) => updatePref('showAmbientPlayerBackdrop', v)
        )}
      </View>
    </>
  );

  const renderGlassPage = () => (
    <>
      {/* Live Pinned-Style Glass Preview Stage (Square SettingsPage.Glass) */}
      <View style={[styles.previewStage, { borderColor: theme.border }]}>
        <LinearGradient
          colors={['#1E3A5F', '#2E7D6B', '#C97B36', '#8F3A4D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.previewTag}>LIVE PREVIEW</Text>

        {/* Mini-player preview */}
        <GlassSurface
          style={styles.previewMini}
          borderRadius={22}
          intensity={prefs.glassIntensity}
          strong
        >
          <View style={styles.previewMiniRow}>
            <View style={[styles.previewArt, { borderRadius: Math.min(prefs.cardCornerStyle === 'sharp' ? 4 : 9, 10) }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.previewTitle, { color: theme.text }]} numberOfLines={1}>
                Midnight City
              </Text>
              <Text style={[styles.previewSub, { color: theme.textSecondary }]} numberOfLines={1}>
                M83 · Hurry Up, We&apos;re Dreaming
              </Text>
            </View>
            <SkipForward size={15} color={theme.text} />
            <Play size={16} color={theme.text} fill={theme.text} style={{ marginLeft: 12 }} />
          </View>
        </GlassSurface>

        {/* Tab bar preview */}
        <GlassSurface
          style={styles.previewTabs}
          borderRadius={prefs.floatingNavBar ? 26 : 12}
          intensity={prefs.glassIntensity}
          strong
        >
          <View style={styles.previewTabRow}>
            <View style={[styles.previewTabActive, { backgroundColor: theme.accentSoft }]}>
              <Home size={16} color={theme.accent} />
            </View>
            <View style={styles.previewTabIcon}>
              <Disc3 size={16} color={theme.textSecondary} />
            </View>
            <View style={styles.previewTabIcon}>
              <Search size={16} color={theme.textSecondary} />
            </View>
            <View style={styles.previewTabIcon}>
              <Library size={16} color={theme.textSecondary} />
            </View>
          </View>
        </GlassSurface>
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>MATERIAL</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 10 }]}>
            Surface Style
          </Text>
          {renderSegmentedRow<GlassStyleMode>(
            [
              { value: 'frosted', label: 'Frosted' },
              { value: 'translucent', label: 'Translucent' },
              { value: 'solid', label: 'Solid' },
            ],
            prefs.glassStyle,
            (v) => updatePref('glassStyle', v)
          )}
        </View>

        <View
          style={[
            styles.sliderRow,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <View style={styles.sliderHeader}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>Blur Frost</Text>
            <Text style={[styles.sliderVal, { color: theme.textSecondary }]}>
              {Math.round(prefs.glassIntensity)}%
            </Text>
          </View>
          <Slider
            minimumValue={10}
            maximumValue={80}
            step={2}
            value={prefs.glassIntensity}
            minimumTrackTintColor={theme.accent}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.accent}
            onValueChange={(v) => updatePref('glassIntensity', Math.round(v))}
          />
        </View>

        <View
          style={[
            styles.sliderRow,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <View style={styles.sliderHeader}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>Film Opacity</Text>
            <Text style={[styles.sliderVal, { color: theme.textSecondary }]}>
              {Math.round(prefs.glassOpacity * 100)}%
            </Text>
          </View>
          <Slider
            minimumValue={0.4}
            maximumValue={0.95}
            step={0.02}
            value={prefs.glassOpacity}
            minimumTrackTintColor={theme.accent}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.accent}
            onValueChange={(v) => updatePref('glassOpacity', Number(v.toFixed(2)))}
          />
        </View>

        {renderToggleRow(
          'Specular Top Rim',
          'Subtle hairline edge light along glass pills and sheets.',
          prefs.glassSpecularRim,
          (v) => updatePref('glassSpecularRim', v)
        )}
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>CHROME LAYOUT</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        {renderToggleRow(
          'Floating Capsule Dock',
          'Suspend the bottom navigation bar as a rounded pill instead of an edge-to-edge bar.',
          prefs.floatingNavBar,
          (v) => updatePref('floatingNavBar', v),
          true
        )}

        {renderToggleRow(
          'Glass Mini-Player',
          'Use live glass material behind the floating mini-player.',
          prefs.glassOnMiniPlayer,
          (v) => updatePref('glassOnMiniPlayer', v)
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.actionRowBtn,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
        onPress={resetGlassPrefs}
        activeOpacity={0.75}
      >
        <RotateCcw size={16} color={theme.textSecondary} />
        <Text style={[styles.actionRowBtnText, { color: theme.text }]}>
          Reset Glass to Defaults
        </Text>
      </TouchableOpacity>
    </>
  );

  const renderPlaybackPage = () => (
    <>
      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>STREAMING QUALITY</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>Audio Bitrate</Text>
            {audioQuality === 'auto' && (
              <Text style={[styles.sliderVal, { color: theme.accent }]}>
                Active: {effectiveQuality.toUpperCase()}
              </Text>
            )}
          </View>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 12 }]}>
            Auto monitors real load latency and stalls, stepping down on slow networks.
          </Text>
          {renderSegmentedRow<AudioQualityPreference>(
            [
              { value: 'auto', label: 'Auto' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Med' },
              { value: 'low', label: 'Low' },
            ],
            audioQuality,
            (v) => setAudioQuality(v)
          )}
        </View>
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>LISTENING CONTROLS</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 10 }]}>
            Playback Speed
          </Text>
          {renderSegmentedRow<number>(
            [
              { value: 0.75, label: '0.75x' },
              { value: 1.0, label: '1.0x' },
              { value: 1.25, label: '1.25x' },
              { value: 1.5, label: '1.5x' },
            ],
            prefs.playbackSpeed,
            (v) => updatePref('playbackSpeed', v)
          )}
        </View>

        <View
          style={[
            styles.paddedBlock,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <View style={styles.sliderHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Clock size={15} color={theme.accent} />
              <Text style={[styles.rowTitle, { color: theme.text }]}>Sleep Timer</Text>
            </View>
            <Text style={[styles.sliderVal, { color: theme.textSecondary }]}>
              {sleepTimerMinutes > 0 ? `${sleepTimerMinutes} min` : 'Off'}
            </Text>
          </View>
          <View style={{ marginTop: 10 }}>
            {renderSegmentedRow<number>(
              [
                { value: 0, label: 'Off' },
                { value: 15, label: '15m' },
                { value: 30, label: '30m' },
                { value: 45, label: '45m' },
                { value: 60, label: '60m' },
              ],
              sleepTimerMinutes,
              (v) => setSleepTimer(v)
            )}
          </View>
        </View>

        {renderToggleRow(
          'Skip Non-Music Parts (SponsorBlock)',
          'Automatically skip intros, outros, and skits in music videos once per play.',
          prefs.sponsorBlockEnabled,
          (v) => updatePref('sponsorBlockEnabled', v)
        )}

        {renderToggleRow(
          'Prefetch Next Track',
          'Pre-resolve the upcoming track in the background for instant transitions.',
          prefs.prefetchNextTrack,
          (v) => updatePref('prefetchNextTrack', v)
        )}

        {renderToggleRow(
          'Endless Radio Autoplay',
          'Automatically queue related tracks when your current queue finishes.',
          prefs.autoplayRadio,
          (v) => updatePref('autoplayRadio', v)
        )}
      </View>
    </>
  );

  const renderLyricsPage = () => (
    <>
      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>DISPLAY</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 10 }]}>
            Lyrics Font Size
          </Text>
          {renderSegmentedRow<LyricsFontSize>(
            [
              { value: 'compact', label: 'Compact' },
              { value: 'standard', label: 'Standard' },
              { value: 'large', label: 'Large' },
            ],
            prefs.lyricsFontSize,
            (v) => updatePref('lyricsFontSize', v)
          )}
        </View>

        <View
          style={[
            styles.paddedBlock,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 10 }]}>
            Text Alignment
          </Text>
          {renderSegmentedRow<LyricsAlignment>(
            [
              { value: 'left', label: 'Editorial Left' },
              { value: 'center', label: 'Centered' },
            ],
            prefs.lyricsAlign,
            (v) => updatePref('lyricsAlign', v)
          )}
        </View>

        {renderToggleRow(
          'Auto-Scroll Synced Lyrics',
          'Smoothly keep the active singing line centered during playback.',
          prefs.lyricsAutoScroll,
          (v) => updatePref('lyricsAutoScroll', v)
        )}
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>TIMING</Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.sliderRow}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>Sync Delay Offset</Text>
            <Text style={[styles.sliderVal, { color: theme.accent }]}>
              {prefs.lyricsOffsetMs >= 0 ? '+' : ''}
              {(prefs.lyricsOffsetMs / 1000).toFixed(2)}s
            </Text>
          </View>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 6 }]}>
            Compensate for Bluetooth headphone latency when reading synced lyrics.
          </Text>
          <Slider
            minimumValue={-2000}
            maximumValue={2000}
            step={100}
            value={prefs.lyricsOffsetMs}
            minimumTrackTintColor={theme.accent}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.accent}
            onValueChange={(v) => updatePref('lyricsOffsetMs', Math.round(v))}
          />
        </View>
      </View>
    </>
  );

  const renderStoragePage = () => {
    const musicRatio = downloadedTracks.length > 0 ? 0.72 : 0.08;
    const cacheRatio = 0.22;

    return (
      <>
        <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>STORAGE BREAKDOWN</Text>
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: theme.cardSurface, borderColor: theme.border },
          ]}
        >
          <View style={styles.paddedBlock}>
            <Text style={[styles.storageBigNum, { color: theme.text }]}>{downloadMb} MB</Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 14 }]}>
              {downloadedTracks.length} offline track{downloadedTracks.length === 1 ? '' : 's'}{' '}
              stored locally
            </Text>

            {/* Segmented Storage Capsule Bar (Square StorageChart) */}
            <View style={[styles.storageBarTrack, { backgroundColor: theme.surfaceSubtle }]}>
              <View
                style={[
                  styles.storageSegment,
                  { flex: musicRatio, backgroundColor: theme.accent },
                ]}
              />
              <View
                style={[
                  styles.storageSegment,
                  { flex: cacheRatio, backgroundColor: theme.textSubdued },
                ]}
              />
              <View style={{ flex: Math.max(0.06, 1 - musicRatio - cacheRatio) }} />
            </View>

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: theme.accent }]} />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                  Offline Audio
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: theme.textSubdued }]} />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>
                  Stream & Lyrics Cache
                </Text>
              </View>
            </View>
          </View>
        </View>

        <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>MAINTENANCE</Text>
        <TouchableOpacity
          style={[
            styles.actionRowBtn,
            { backgroundColor: theme.cardSurface, borderColor: theme.border },
          ]}
          onPress={handleClearCache}
          activeOpacity={0.75}
        >
          <Trash2 size={17} color={cacheMessage ? theme.success : theme.textSecondary} />
          <Text
            style={[
              styles.actionRowBtnText,
              { color: cacheMessage ? theme.success : theme.text },
            ]}
          >
            {cacheMessage || 'Clear Stream & Lyrics Cache'}
          </Text>
        </TouchableOpacity>

        {downloadedTracks.length > 0 && (
          <TouchableOpacity
            style={[
              styles.actionRowBtn,
              {
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                borderColor: 'rgba(239, 68, 68, 0.3)',
                marginTop: 10,
              },
            ]}
            onPress={handleRemoveAllDownloads}
            activeOpacity={0.75}
          >
            <ArrowDownToLine size={17} color={theme.error} />
            <Text style={[styles.actionRowBtnText, { color: theme.error }]}>
              Remove All Offline Downloads
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.actionRowBtn,
            { backgroundColor: theme.cardSurface, borderColor: theme.border, marginTop: 10 },
          ]}
          onPress={() => {
            resetAllPrefs();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          }}
          activeOpacity={0.75}
        >
          <RotateCcw size={16} color={theme.textSecondary} />
          <Text style={[styles.actionRowBtnText, { color: theme.text }]}>
            Reset All Preferences
          </Text>
        </TouchableOpacity>
      </>
    );
  };

  const renderAboutPage = () => (
    <>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <Text style={[styles.aboutVersion, { color: theme.text }]}>OpenTune 1.1</Text>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginTop: 4 }]}>
            Open-source privacy-friendly music streaming & offline player built with React Native
            and Expo SDK 54.
          </Text>
        </View>
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>
        CREDITS & INSPIRATION
      </Text>
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.cardSurface, borderColor: theme.border },
        ]}
      >
        <View style={styles.paddedBlock}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Sparkles size={17} color={theme.accent} />
            <Text style={[styles.rowTitle, { color: theme.text, fontSize: 16 }]}>
              Inspired by Square
            </Text>
          </View>
          <Text style={[styles.creditCopy, { color: theme.textSecondary }]}>
            OpenTune&apos;s multi-client InnerTube streaming resolver, 403 warm-up probing,
            BandwidthWatch adaptive bitrate stepping, position-preserving error recovery,
            SponsorBlock skipping, neutral-ground visual system, and modular Settings experience
            are inspired by{' '}
            <Text style={{ color: theme.text, fontWeight: '700' }}>Square</Text> by{' '}
            <Text style={{ color: theme.text, fontWeight: '700' }}>Lelonio</Text> (GPL-3.0). All
            code in OpenTune is an independent clean-room TypeScript implementation.
          </Text>

          <TouchableOpacity
            style={[
              styles.linkPill,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
            onPress={() => Linking.openURL('https://github.com/Lelonio/Square')}
          >
            <HeartHandshake size={14} color={theme.accent} />
            <Text style={[styles.linkPillText, { color: theme.accent }]}>
              github.com/Lelonio/Square
            </Text>
            <ExternalLink size={13} color={theme.accent} />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.paddedBlock,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <Text style={[styles.rowTitle, { color: theme.text, marginBottom: 4 }]}>
            Ecosystem Acknowledgements
          </Text>
          <Text style={[styles.creditCopy, { color: theme.textSecondary }]}>
            Metrolist InnerTube client patterns · LRCLIB synchronized lyrics · SponsorBlock
            music_offtopic · Expo Audio & React Native.
          </Text>
        </View>
      </View>
    </>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      {/* Square-style Settings Header: circular back button + displayLarge title */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={[
            styles.backCircle,
            { backgroundColor: theme.cardSurface, borderColor: theme.border },
          ]}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {PAGE_TITLES[page]}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {page === 'index' && renderIndexHub()}
        {page === 'appearance' && renderAppearancePage()}
        {page === 'glass' && renderGlassPage()}
        {page === 'playback' && renderPlaybackPage()}
        {page === 'lyrics' && renderLyricsPage()}
        {page === 'storage' && renderStoragePage()}
        {page === 'about' && renderAboutPage()}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 14,
  },
  backCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1.0,
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 60,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginBottom: 14,
    gap: 14,
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  profileMeta: {
    fontSize: 12.5,
  },
  enginePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  enginePillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  hubTile: {
    width: '48.3%',
    minHeight: 130,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    justifyContent: 'space-between',
  },
  hubTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTileTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  hubTileMeta: {
    fontSize: 12,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 28,
  },
  groupLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 8,
  },
  sectionCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  paddedBlock: {
    padding: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  rowSubtitle: {
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  segmentedWrap: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  segmentedBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  swatchItem: {
    width: '25%',
    alignItems: 'center',
    gap: 6,
  },
  swatchOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  previewStage: {
    height: 176,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    justifyContent: 'flex-end',
    gap: 8,
    marginBottom: 4,
  },
  previewTag: {
    position: 'absolute',
    top: 12,
    left: 14,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  previewMini: {
    height: 48,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  previewMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewArt: {
    width: 32,
    height: 32,
    backgroundColor: '#F5B041',
    marginRight: 10,
  },
  previewTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 11,
  },
  previewTabs: {
    height: 46,
    padding: 4,
  },
  previewTabRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewTabActive: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTabIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  sliderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sliderVal: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actionRowBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingVertical: 15,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionRowBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  storageBigNum: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  storageBarTrack: {
    height: 14,
    borderRadius: 7,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  storageSegment: {
    height: '100%',
    borderRadius: 4,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '500',
  },
  aboutVersion: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  creditCopy: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  linkPill: {
    marginTop: 14,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linkPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
