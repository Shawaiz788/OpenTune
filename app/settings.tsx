/**
 * Full-Fledged Multi-Page Settings Hub (Inspired by Square)
 *
 * Every UI setting updates a LIVE preview stage AND transforms the Settings
 * screen itself immediately (corners, text scale, compact density, OLED pure black,
 * light/dark, accent, tinted surfaces, glass blur/opacity/rim, dock style, player cover style).
 * Also includes Playlist Transfer (Spotify/YT/M3U) and Monthly Listening Recap!
 */
import React, { useEffect, useState } from 'react';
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
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Disc3,
  Download,
  ExternalLink,
  HardDrive,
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
  NavBarStyle,
  PlayerCoverStyle,
  TextSizePreset,
  ThemeMode,
  usePreferences,
} from '../src/context/PreferencesContext';
import { useAudioPlayer } from '../src/context/AudioPlayerContext';
import { useLibrary } from '../src/context/LibraryContext';
import { useDownload } from '../src/context/DownloadContext';
import { AudioQualityPreference } from '../src/services/bandwidth-watch';
import { ApiCache } from '../src/services/cache';
import { DownloadService } from '../src/services/download';
import { ListeningRecap } from '../src/services/recap';
import { GlassSurface } from '../src/components/common/GlassSurface';
import { ScalePressable } from '../src/components/common/ScalePressable';
import { ImportPlaylistModal } from '../src/components/library/ImportPlaylistModal';

type SettingsPage =
  | 'index'
  | 'appearance'
  | 'glass'
  | 'playback'
  | 'lyrics'
  | 'storage'
  | 'recap'
  | 'about';

const PAGE_TITLES: Record<SettingsPage, string> = {
  index: 'Settings',
  appearance: 'Appearance',
  glass: 'Glass & Chrome',
  playback: 'Playback',
  lyrics: 'Lyrics',
  storage: 'Downloads & Storage',
  recap: 'Listening Recap',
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
  const [showImportModal, setShowImportModal] = useState(false);
  const [recap, setRecap] = useState<{
    monthLabel: string;
    totalMinutes: number;
    totalPlays: number;
    topTracks: { track: any; plays: number; listenedMs: number }[];
    topArtists: { name: string; plays: number; minutes: number }[];
  } | null>(null);

  useEffect(() => {
    if (page === 'recap' || page === 'index') {
      ListeningRecap.getCurrentMonthSummary().then(setRecap).catch(() => {});
    }
  }, [page]);

  const handleBack = () => {
    if (page === 'index') router.back();
    else setPage('index');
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
      `Delete ${downloadedTracks.length} offline track${
        downloadedTracks.length === 1 ? '' : 's'
      } from your device?`,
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

  const fs = theme.fontScale;
  const cardStyle = {
    backgroundColor: theme.cardSurface,
    borderColor: theme.border,
    borderRadius: theme.cardRadius,
  };

  const renderSegmentedRow = <T extends string | number>(
    options: { value: T; label: string }[],
    current: T,
    onSelect: (v: T) => void
  ) => (
    <View
      style={[
        styles.segmentedWrap,
        {
          backgroundColor: theme.surfaceSubtle,
          borderColor: theme.border,
          borderRadius: Math.max(8, theme.tileRadius),
        },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === current;
        return (
          <TouchableOpacity
            key={String(opt.value)}
            style={[
              styles.segmentedBtn,
              { borderRadius: Math.max(6, theme.tileRadius - 3) },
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
                {
                  fontSize: 12.5 * fs,
                  color: active ? theme.onAccent : theme.textSecondary,
                },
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
        { paddingVertical: prefs.compactMode ? 10 : 14 },
        !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
      ]}
    >
      <View style={styles.rowTextWrap}>
        <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs }]}>{title}</Text>
        <Text style={[styles.rowSubtitle, { color: theme.textSecondary, fontSize: 12.2 * fs }]}>
          {subtitle}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          Haptics.selectionAsync().catch(() => {});
          onChange(v);
        }}
        trackColor={{
          false: theme.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)',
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
        meta: `${prefs.glassStyle} · ${Math.round(prefs.glassOpacity * 100)}% film`,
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
        id: 'recap',
        title: 'Listening Recap',
        meta: recap ? `${recap.totalMinutes} min · ${recap.totalPlays} plays` : 'Monthly stats',
        icon: <BarChart3 size={22} color={theme.accent} />,
      },
      {
        id: 'storage',
        title: 'Storage',
        meta: `${downloadedTracks.length} offline · ${downloadMb} MB`,
        icon: <HardDrive size={22} color={theme.accent} />,
      },
    ];

    return (
      <>
        {/* Profile + Quick Import Card */}
        <View style={[styles.profileCard, cardStyle]}>
          <View style={[styles.profileAvatar, { backgroundColor: theme.accentSoft }]}>
            <Disc3 size={28} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.text, fontSize: 17 * fs }]}>
              OpenTune Studio
            </Text>
            <Text style={[styles.profileMeta, { color: theme.textSecondary }]}>
              {likedTracks.length} liked · {customPlaylists.length} playlists ·{' '}
              {downloadedTracks.length} offline
            </Text>
          </View>
          <View style={[styles.enginePill, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.enginePillText, { color: theme.accent }]}>{streamBadge}</Text>
          </View>
        </View>

        {/* Direct Spotify / YouTube Playlist Transfer Banner */}
        <ScalePressable
          style={[
            styles.importBanner,
            {
              backgroundColor: theme.accentSoft,
              borderColor: theme.accentBorder,
              borderRadius: theme.cardRadius,
            },
          ]}
          onPress={() => setShowImportModal(true)}
          scaleTo={0.98}
        >
          <View style={[styles.tileIconBadge, { backgroundColor: theme.accent }]}>
            <Download size={20} color={theme.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.text, fontSize: 15.5 * fs }]}>
              Import Playlists from Spotify or YouTube
            </Text>
            <Text style={[styles.profileMeta, { color: theme.textSecondary }]}>
              Paste a public playlist link or M3U tracklist — zero login needed
            </Text>
          </View>
          <ChevronRight size={18} color={theme.accent} />
        </ScalePressable>

        {/* 2-Column Settings Grid */}
        <View style={styles.tileGrid}>
          {tiles.map((tile) => (
            <ScalePressable
              key={tile.id}
              style={[styles.hubTile, cardStyle, { minHeight: prefs.compactMode ? 108 : 128 }]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setPage(tile.id);
              }}
              scaleTo={0.96}
            >
              <View style={styles.hubTileTop}>
                <View
                  style={[
                    styles.tileIconBadge,
                    { backgroundColor: theme.accentSoft, borderRadius: theme.tileRadius },
                  ]}
                >
                  {tile.icon}
                </View>
                <ChevronRight size={16} color={theme.textSubdued} />
              </View>
              <View>
                <Text style={[styles.hubTileTitle, { color: theme.text, fontSize: 16 * fs }]}>
                  {tile.title}
                </Text>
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

        {/* About & Credits Row */}
        <ScalePressable
          style={[styles.aboutRowCard, cardStyle]}
          onPress={() => setPage('about')}
          scaleTo={0.98}
        >
          <View
            style={[
              styles.tileIconBadge,
              { backgroundColor: theme.accentSoft, borderRadius: theme.tileRadius },
            ]}
          >
            <Info size={20} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTileTitle, { color: theme.text, fontSize: 15.5 * fs }]}>
              About & Credits
            </Text>
            <Text style={[styles.hubTileMeta, { color: theme.textSecondary }]}>
              OpenTune 1.1 · Square inspiration & acknowledgements
            </Text>
          </View>
          <ChevronRight size={17} color={theme.textSubdued} />
        </ScalePressable>
      </>
    );
  };

  const renderAppearancePage = () => (
    <>
      {/* LIVE Interactive Appearance Preview Card — Every tap below morphs this immediately! */}
      <View
        style={[
          styles.liveAppearanceBox,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={styles.liveTopBar}>
          <View>
            <Text style={[styles.previewMiniEyebrow, { color: theme.accent }]}>LIVE UI PREVIEW</Text>
            <Text
              style={[
                styles.liveHeading,
                { color: theme.text, fontSize: 20 * fs },
              ]}
            >
              Good evening
            </Text>
          </View>
          <View
            style={[
              styles.livePlayOrb,
              { backgroundColor: theme.accent },
            ]}
          >
            <Play size={15} color={theme.onAccent} fill={theme.onAccent} style={{ marginLeft: 2 }} />
          </View>
        </View>

        <View style={styles.liveChipRow}>
          <View style={[styles.liveChip, { backgroundColor: theme.accent }]}>
            <Text style={[styles.liveChipText, { color: theme.onAccent }]}>For You</Text>
          </View>
          <View style={[styles.liveChip, { backgroundColor: theme.chipBg }]}>
            <Text style={[styles.liveChipText, { color: theme.textSecondary }]}>Trending</Text>
          </View>
          <View style={[styles.liveChip, { backgroundColor: theme.chipBg }]}>
            <Text style={[styles.liveChipText, { color: theme.textSecondary }]}>Artists</Text>
          </View>
        </View>

        <View
          style={[
            styles.liveTrackCard,
            {
              backgroundColor: theme.cardSurface,
              borderColor: theme.border,
              borderRadius: theme.tileRadius,
              paddingVertical: prefs.compactMode ? 7 : 11,
            },
          ]}
        >
          <LinearGradient
            colors={['#0F766E', '#F59E0B']}
            style={[
              styles.liveThumb,
              {
                borderRadius:
                  prefs.playerCoverStyle === 'vinyl'
                    ? 999
                    : prefs.cardCornerStyle === 'sharp'
                    ? 3
                    : theme.tileRadius - 3,
              },
            ]}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.liveTrackTitle,
                { color: theme.accent, fontSize: 14 * fs },
              ]}
            >
              After Hours
            </Text>
            <Text style={[styles.liveTrackArtist, { color: theme.textSecondary, fontSize: 11.5 * fs }]}>
              The Weeknd · {prefs.playerCoverStyle.toUpperCase()} · {prefs.cardCornerStyle.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>THEME & SURFACE</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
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
          'Pitch black #000000 canvas with high-contrast hairline card borders.',
          prefs.pureBlack,
          (v) => updatePref('pureBlack', v)
        )}

        {renderToggleRow(
          'Tinted Surface Cards',
          'Subtly wash cards and borders with your chosen accent color.',
          prefs.tintedSurfaces,
          (v) => updatePref('tintedSurfaces', v)
        )}
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>ACCENT COLOR</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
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

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>GEOMETRY & TYPOGRAPHY</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
            Corner Geometry
          </Text>
          {renderSegmentedRow<CardCornerStyle>(
            [
              { value: 'sharp', label: 'Sharp (4px)' },
              { value: 'rounded', label: 'Rounded' },
              { value: 'soft', label: 'Soft (28px)' },
            ],
            prefs.cardCornerStyle,
            (v) => updatePref('cardCornerStyle', v)
          )}
        </View>

        <View
          style={[
            styles.paddedBlock,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
            Text Size
          </Text>
          {renderSegmentedRow<TextSizePreset>(
            [
              { value: 'small', label: 'Small' },
              { value: 'default', label: 'Default' },
              { value: 'large', label: 'Large' },
            ],
            prefs.textSize,
            (v) => updatePref('textSize', v)
          )}
        </View>

        <View
          style={[
            styles.paddedBlock,
            { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
          ]}
        >
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
            Full Player Artwork Style
          </Text>
          {renderSegmentedRow<PlayerCoverStyle>(
            [
              { value: 'rounded', label: 'Rounded' },
              { value: 'square', label: 'Square' },
              { value: 'vinyl', label: 'Vinyl Disc' },
            ],
            prefs.playerCoverStyle,
            (v) => updatePref('playerCoverStyle', v)
          )}
        </View>

        {renderToggleRow(
          'Compact Density',
          'Smaller artwork cards and tighter vertical rows across Home, Library & Search.',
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
      {/* High-contrast striped color stage so Blur, Opacity, Style & Rim changes are 100% obvious! */}
      <View
        style={[
          styles.previewStage,
          { borderColor: theme.border, borderRadius: theme.cardRadius },
        ]}
      >
        <View style={styles.previewStripes}>
          <View style={[styles.stripe, { backgroundColor: '#E11D48' }]} />
          <View style={[styles.stripe, { backgroundColor: '#F59E0B' }]} />
          <View style={[styles.stripe, { backgroundColor: '#10B981' }]} />
          <View style={[styles.stripe, { backgroundColor: '#0284C7' }]} />
          <View style={[styles.stripe, { backgroundColor: '#4F46E5' }]} />
        </View>
        <Text style={styles.previewTag}>
          LIVE GLASS PREVIEW · {prefs.glassStyle.toUpperCase()} · {Math.round(prefs.glassOpacity * 100)}%
        </Text>

        <GlassSurface style={styles.previewMini} borderRadius={22} strong>
          <View style={styles.previewMiniRow}>
            <View style={styles.previewArt} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.previewTitle, { color: theme.text }]} numberOfLines={1}>
                Midnight City
              </Text>
              <Text style={[styles.previewSub, { color: theme.textSecondary }]} numberOfLines={1}>
                M83 · Live frosted preview
              </Text>
            </View>
            <SkipForward size={15} color={theme.text} />
            <Play size={16} color={theme.text} fill={theme.text} style={{ marginLeft: 12 }} />
          </View>
        </GlassSurface>

        <GlassSurface
          style={[
            styles.previewTabs,
            prefs.navBarStyle === 'compact' && { width: '72%', alignSelf: 'center' },
          ]}
          borderRadius={prefs.navBarStyle === 'classic' ? 8 : 28}
          strong
        >
          <View style={styles.previewTabRow}>
            <View style={[styles.previewTabActive, { backgroundColor: theme.accentSoft }]}>
              <Home size={16} color={theme.accent} />
            </View>
            <View style={styles.previewTabIcon}>
              <Compass size={16} color={theme.textSecondary} />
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
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
            Glass Surface Style
          </Text>
          {renderSegmentedRow<GlassStyleMode>(
            [
              { value: 'frosted', label: 'Frosted Blur' },
              { value: 'translucent', label: 'Clear Tint' },
              { value: 'solid', label: 'Solid Matte' },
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
            <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs }]}>
              Blur Frost
            </Text>
            <Text style={[styles.sliderVal, { color: theme.accent }]}>
              {Math.round(prefs.glassIntensity)}%
            </Text>
          </View>
          <Slider
            minimumValue={0}
            maximumValue={100}
            step={4}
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
            <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs }]}>
              Film Opacity
            </Text>
            <Text style={[styles.sliderVal, { color: theme.accent }]}>
              {Math.round(prefs.glassOpacity * 100)}%
            </Text>
          </View>
          <Slider
            minimumValue={0.18}
            maximumValue={0.96}
            step={0.02}
            value={prefs.glassOpacity}
            minimumTrackTintColor={theme.accent}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.accent}
            onValueChange={(v) => updatePref('glassOpacity', Number(v.toFixed(2)))}
          />
        </View>

        {renderToggleRow(
          'Specular Edge Highlight',
          'Crisp light rim around floating dock, mini-player, and glass sheets.',
          prefs.glassSpecularRim,
          (v) => updatePref('glassSpecularRim', v)
        )}
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>NAVIGATION DOCK</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
            Tab Bar Layout
          </Text>
          {renderSegmentedRow<NavBarStyle>(
            [
              { value: 'floating', label: 'Floating' },
              { value: 'compact', label: 'Compact Pill' },
              { value: 'classic', label: 'Classic Bar' },
            ],
            prefs.navBarStyle,
            (v) => updatePref('navBarStyle', v)
          )}
        </View>

        {renderToggleRow(
          'Glass Mini-Player',
          'Apply frosted glass surface to the floating mini-player.',
          prefs.glassOnMiniPlayer,
          (v) => updatePref('glassOnMiniPlayer', v)
        )}
      </View>

      <TouchableOpacity
        style={[styles.actionRowBtn, cardStyle]}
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
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs }]}>
              Audio Bitrate
            </Text>
            {audioQuality === 'auto' && (
              <Text style={[styles.sliderVal, { color: theme.accent }]}>
                Active: {effectiveQuality.toUpperCase()}
              </Text>
            )}
          </View>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 12 }]}>
            Auto monitors real load latency and stalls, stepping down smoothly on slow networks.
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
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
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
              <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs }]}>
                Sleep Timer
              </Text>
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
          'Automatically queue related tracks when your current queue ends.',
          prefs.autoplayRadio,
          (v) => updatePref('autoplayRadio', v)
        )}
      </View>
    </>
  );

  const renderLyricsPage = () => (
    <>
      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>DISPLAY</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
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
          <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs, marginBottom: 10 }]}>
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
          'Keep the active singing line smoothly centered during playback.',
          prefs.lyricsAutoScroll,
          (v) => updatePref('lyricsAutoScroll', v)
        )}
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>TIMING</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.sliderRow}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.rowTitle, { color: theme.text, fontSize: 15 * fs }]}>
              Sync Delay Offset
            </Text>
            <Text style={[styles.sliderVal, { color: theme.accent }]}>
              {prefs.lyricsOffsetMs >= 0 ? '+' : ''}
              {(prefs.lyricsOffsetMs / 1000).toFixed(2)}s
            </Text>
          </View>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 6 }]}>
            Adjust for Bluetooth headphone audio latency.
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

  const renderRecapPage = () => (
    <>
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <Text style={[styles.previewMiniEyebrow, { color: theme.accent }]}>
            {(recap?.monthLabel || 'THIS MONTH').toUpperCase()}
          </Text>
          <View style={styles.recapStatsRow}>
            <View style={styles.recapStatBox}>
              <Text style={[styles.storageBigNum, { color: theme.text }]}>
                {recap?.totalMinutes ?? 0}
              </Text>
              <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
                Minutes listened
              </Text>
            </View>
            <View style={styles.recapStatBox}>
              <Text style={[styles.storageBigNum, { color: theme.text }]}>
                {recap?.totalPlays ?? 0}
              </Text>
              <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
                Tracks played
              </Text>
            </View>
          </View>
        </View>
      </View>

      <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>TOP SONGS THIS MONTH</Text>
      <View style={[styles.sectionCard, cardStyle]}>
        {recap && recap.topTracks.length > 0 ? (
          recap.topTracks.map((entry, idx) => (
            <View
              key={entry.track.id}
              style={[
                styles.settingRow,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
              ]}
            >
              <Text style={[styles.recapRank, { color: theme.accent }]}>{idx + 1}</Text>
              <View style={styles.rowTextWrap}>
                <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                  {entry.track.title}
                </Text>
                <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                  {entry.track.artist}
                </Text>
              </View>
              <Text style={[styles.sliderVal, { color: theme.textSecondary }]}>
                {entry.plays}×
              </Text>
            </View>
          ))
        ) : (
          <View style={styles.paddedBlock}>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
              Play songs to build your monthly listening recap automatically.
            </Text>
          </View>
        )}
      </View>

      {recap && recap.topArtists.length > 0 && (
        <>
          <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>TOP ARTISTS</Text>
          <View style={[styles.sectionCard, cardStyle]}>
            {recap.topArtists.map((a, idx) => (
              <View
                key={a.name}
                style={[
                  styles.settingRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
                ]}
              >
                <Text style={[styles.recapRank, { color: theme.accent }]}>{idx + 1}</Text>
                <Text style={[styles.rowTitle, { color: theme.text, flex: 1 }]}>{a.name}</Text>
                <Text style={[styles.sliderVal, { color: theme.textSecondary }]}>
                  {a.plays} plays · {a.minutes}m
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </>
  );

  const renderStoragePage = () => {
    const musicRatio = downloadedTracks.length > 0 ? 0.72 : 0.08;
    const cacheRatio = 0.22;

    return (
      <>
        <Text style={[styles.groupLabel, { color: theme.textSubdued }]}>STORAGE BREAKDOWN</Text>
        <View style={[styles.sectionCard, cardStyle]}>
          <View style={styles.paddedBlock}>
            <Text style={[styles.storageBigNum, { color: theme.text }]}>{downloadMb} MB</Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary, marginBottom: 14 }]}>
              {downloadedTracks.length} offline track{downloadedTracks.length === 1 ? '' : 's'}{' '}
              stored locally
            </Text>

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
          style={[styles.actionRowBtn, cardStyle]}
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
                borderRadius: theme.cardRadius,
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
          style={[styles.actionRowBtn, cardStyle, { marginTop: 10 }]}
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
      <View style={[styles.sectionCard, cardStyle]}>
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
      <View style={[styles.sectionCard, cardStyle]}>
        <View style={styles.paddedBlock}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Sparkles size={17} color={theme.accent} />
            <Text style={[styles.rowTitle, { color: theme.text, fontSize: 16 * fs }]}>
              Inspired by Square
            </Text>
          </View>
          <Text style={[styles.creditCopy, { color: theme.textSecondary }]}>
            OpenTune&apos;s multi-client InnerTube streaming resolver, 403 warm-up probing,
            BandwidthWatch adaptive bitrate stepping, position-preserving error recovery,
            SponsorBlock skipping, SongCounterparts edit-type matching, neutral-ground visual
            system, and modular Settings hub are inspired by{' '}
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
            Metrolist InnerTube client specs · LRCLIB synced lyrics · SponsorBlock music_offtopic ·
            Expo Audio & React Native.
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
        <Text
          style={[styles.headerTitle, { color: theme.text, fontSize: 30 * fs }]}
          numberOfLines={1}
        >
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
        {page === 'recap' && renderRecapPage()}
        {page === 'storage' && renderStoragePage()}
        {page === 'about' && renderAboutPage()}
      </ScrollView>

      <ImportPlaylistModal
        visible={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={(id) => router.push(`/playlist/${id}` as any)}
      />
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
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
    marginBottom: 12,
    gap: 14,
  },
  importBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 14,
    gap: 12,
  },
  profileAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontWeight: '700',
    letterSpacing: -0.25,
    marginBottom: 2,
  },
  profileMeta: {
    fontSize: 12.2,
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
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
    justifyContent: 'space-between',
  },
  aboutRowCard: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  hubTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTileTitle: {
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  hubTileMeta: {
    fontSize: 12,
  },
  liveAppearanceBox: {
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginBottom: 6,
  },
  liveTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  previewMiniEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginBottom: 2,
  },
  liveHeading: {
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  livePlayOrb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveChipRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  liveChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  liveTrackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 11,
  },
  liveThumb: {
    width: 38,
    height: 38,
  },
  liveTrackTitle: {
    fontWeight: '700',
    marginBottom: 1,
  },
  liveTrackArtist: {
    fontWeight: '500',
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
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  paddedBlock: {
    padding: 15,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    gap: 12,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  rowSubtitle: {
    lineHeight: 17,
    marginTop: 2,
  },
  segmentedWrap: {
    flexDirection: 'row',
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  segmentedBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedLabel: {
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
    height: 186,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    justifyContent: 'flex-end',
    gap: 9,
    marginBottom: 4,
  },
  previewStripes: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
  },
  stripe: {
    flex: 1,
    height: '100%',
  },
  previewTag: {
    position: 'absolute',
    top: 10,
    left: 12,
    color: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.42)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  previewMini: {
    height: 50,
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
    borderRadius: 8,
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
    paddingHorizontal: 15,
    paddingVertical: 13,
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
    paddingVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionRowBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  recapStatsRow: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 8,
  },
  recapStatBox: {
    flex: 1,
  },
  recapRank: {
    fontSize: 16,
    fontWeight: '800',
    width: 20,
    textAlign: 'center',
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
