import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Plus,
  Heart,
  ListMusic,
  ArrowDownToLine,
  ChevronRight,
  LayoutGrid,
  List,
  Download,
} from 'lucide-react-native';
import { usePreferences } from '../../src/context/PreferencesContext';
import { useLibrary } from '../../src/context/LibraryContext';
import { useDownload } from '../../src/context/DownloadContext';
import { CreatePlaylistModal } from '../../src/components/library/CreatePlaylistModal';
import { ImportPlaylistModal } from '../../src/components/library/ImportPlaylistModal';
import { TrackRow } from '../../src/components/common/TrackRow';
import { ScalePressable } from '../../src/components/common/ScalePressable';
import { ArtworkImage } from '../../src/components/common/ArtworkImage';

const { width } = Dimensions.get('window');
const GRID_CARD_SIZE = (width - 54) / 2;

type LibraryFilter = 'all' | 'playlists' | 'downloads' | 'recent';

export default function LibraryScreen() {
  const router = useRouter();
  const { prefs, theme, updatePref } = usePreferences();
  const { likedTracks, customPlaylists, recentlyPlayed } = useLibrary();
  const { downloadedTracks } = useDownload();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const isGrid = prefs.libraryViewMode === 'grid';

  const pills: { id: LibraryFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'downloads', label: `Offline (${downloadedTracks.length})` },
    { id: 'recent', label: 'History' },
  ];

  const totalCollections = customPlaylists.length + 1;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.eyebrow, { color: theme.textSubdued }]}>
            {totalCollections} PLAYLIST{totalCollections === 1 ? '' : 'S'} · {likedTracks.length}{' '}
            LIKED
          </Text>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Library</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
            onPress={() => setShowImportModal(true)}
            activeOpacity={0.75}
          >
            <Download size={18} color={theme.accent} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
            onPress={() => updatePref('libraryViewMode', isGrid ? 'list' : 'grid')}
            activeOpacity={0.75}
          >
            {isGrid ? (
              <List size={19} color={theme.text} />
            ) : (
              <LayoutGrid size={19} color={theme.text} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
            onPress={() => setShowCreateModal(true)}
            activeOpacity={0.75}
          >
            <Plus size={20} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pillsScroll}
        contentContainerStyle={styles.pillsRow}
      >
        {pills.map((p) => {
          const active = filter === p.id;
          return (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? theme.chipActiveBg : theme.chipBg,
                  borderColor: active ? theme.chipActiveBg : theme.border,
                },
              ]}
              onPress={() => setFilter(p.id)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: active ? theme.chipActiveText : theme.textSecondary },
                  active && { fontWeight: '700' },
                ]}
              >
                {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {(filter === 'all' || filter === 'playlists') && isGrid ? (
          <View style={styles.collectionGrid}>
            <ScalePressable
              style={[styles.gridItem, { width: GRID_CARD_SIZE }]}
              onPress={() => router.push('/playlist/liked' as any)}
              scaleTo={0.96}
            >
              <LinearGradient
                colors={['#E11D48', '#FB7185']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.gridArt,
                  { width: GRID_CARD_SIZE, height: GRID_CARD_SIZE, borderRadius: theme.cardRadius },
                ]}
              >
                <Heart size={42} color="#FFFFFF" fill="#FFFFFF" />
              </LinearGradient>
              <Text style={[styles.gridTitle, { color: theme.text }]} numberOfLines={1}>
                Liked Songs
              </Text>
              <Text style={[styles.gridMeta, { color: theme.textSecondary }]}>
                {likedTracks.length} track{likedTracks.length === 1 ? '' : 's'}
              </Text>
            </ScalePressable>

            <ScalePressable
              style={[styles.gridItem, { width: GRID_CARD_SIZE }]}
              onPress={() => setFilter('downloads')}
              scaleTo={0.96}
            >
              <LinearGradient
                colors={['#0F766E', '#14B8A6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.gridArt,
                  { width: GRID_CARD_SIZE, height: GRID_CARD_SIZE, borderRadius: theme.cardRadius },
                ]}
              >
                <ArrowDownToLine size={38} color="#FFFFFF" />
              </LinearGradient>
              <Text style={[styles.gridTitle, { color: theme.text }]} numberOfLines={1}>
                Offline Downloads
              </Text>
              <Text style={[styles.gridMeta, { color: theme.textSecondary }]}>
                {downloadedTracks.length} saved
              </Text>
            </ScalePressable>

            {customPlaylists.map((pl, idx) => (
              <ScalePressable
                key={`${pl.id}_${idx}`}
                style={[styles.gridItem, { width: GRID_CARD_SIZE }]}
                onPress={() => router.push(`/playlist/${pl.id}` as any)}
                scaleTo={0.96}
              >
                <View
                  style={[
                    styles.gridArt,
                    {
                      width: GRID_CARD_SIZE,
                      height: GRID_CARD_SIZE,
                      borderRadius: theme.cardRadius,
                      backgroundColor: theme.cardSurface,
                      borderWidth: StyleSheet.hairlineWidth,
                      borderColor: theme.border,
                      overflow: 'hidden',
                    },
                  ]}
                >
                  {pl.thumbnail ? (
                    <ArtworkImage
                      uri={pl.thumbnail}
                      title={pl.title}
                      size={GRID_CARD_SIZE}
                      borderRadius={theme.cardRadius}
                    />
                  ) : (
                    <ListMusic size={34} color={theme.textSubdued} />
                  )}
                </View>
                <Text style={[styles.gridTitle, { color: theme.text }]} numberOfLines={1}>
                  {pl.title}
                </Text>
                <Text style={[styles.gridMeta, { color: theme.textSecondary }]}>
                  {pl.trackCount || 0} tracks
                </Text>
              </ScalePressable>
            ))}
          </View>
        ) : null}

        {(filter === 'all' || filter === 'playlists') && !isGrid && (
          <>
            <ScalePressable
              style={[
                styles.heroCard,
                { backgroundColor: theme.cardSurface, borderColor: theme.border },
              ]}
              onPress={() => router.push('/playlist/liked' as any)}
              scaleTo={0.98}
            >
              <LinearGradient
                colors={['#E11D48', '#FB7185']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.likedGradient, { borderRadius: theme.tileRadius }]}
              >
                <Heart size={24} color="#FFFFFF" fill="#FFFFFF" />
              </LinearGradient>

              <View style={styles.heroInfo}>
                <Text style={[styles.heroTitle, { color: theme.text }]}>Liked Songs</Text>
                <Text style={[styles.heroMeta, { color: theme.textSecondary }]}>
                  {likedTracks.length} track{likedTracks.length === 1 ? '' : 's'}
                </Text>
              </View>
              <ChevronRight size={18} color={theme.textSubdued} />
            </ScalePressable>

            {customPlaylists.map((pl, idx) => (
              <ScalePressable
                key={`${pl.id}_${idx}`}
                style={[
                  styles.playlistRow,
                  { backgroundColor: theme.surfaceSubtle, borderColor: theme.divider },
                ]}
                onPress={() => router.push(`/playlist/${pl.id}` as any)}
                scaleTo={0.98}
              >
                <View
                  style={[
                    styles.playlistIconBox,
                    { backgroundColor: theme.surfaceRaised, borderRadius: theme.tileRadius },
                  ]}
                >
                  {pl.thumbnail ? (
                    <ArtworkImage
                      uri={pl.thumbnail}
                      title={pl.title}
                      size={52}
                      borderRadius={theme.tileRadius}
                    />
                  ) : (
                    <ListMusic size={22} color={theme.textSubdued} />
                  )}
                </View>

                <View style={styles.playlistInfo}>
                  <Text style={[styles.playlistTitle, { color: theme.text }]} numberOfLines={1}>
                    {pl.title}
                  </Text>
                  <Text style={[styles.playlistMeta, { color: theme.textSecondary }]}>
                    Playlist · {pl.trackCount || 0} tracks
                  </Text>
                </View>
                <ChevronRight size={17} color={theme.textSubdued} />
              </ScalePressable>
            ))}
          </>
        )}

        {filter === 'downloads' && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Saved on Device</Text>
            {downloadedTracks.map((track, idx) => (
              <TrackRow
                key={`download_${track.id}_${idx}`}
                track={track}
                index={idx}
                playlistContext={downloadedTracks}
              />
            ))}
            {downloadedTracks.length === 0 && (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: theme.cardSurface, borderColor: theme.border },
                ]}
              >
                <ArrowDownToLine
                  size={34}
                  color={theme.accent}
                  style={{ marginBottom: 12 }}
                />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  No offline tracks yet
                </Text>
                <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                  Tap the download button in the player or track menu to save music locally.
                </Text>
              </View>
            )}
          </View>
        )}

        {(filter === 'all' || filter === 'recent') && recentlyPlayed.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>Recently Played</Text>
            {recentlyPlayed.map((track, idx) => (
              <TrackRow
                key={`${track.id}_${idx}`}
                track={track}
                index={idx}
                playlistContext={recentlyPlayed}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CreatePlaylistModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(id) => router.push(`/playlist/${id}` as any)}
      />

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
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 10,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1.1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillsScroll: {
    flexGrow: 0,
    marginBottom: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 6,
    gap: 8,
  },
  pill: {
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 170,
  },
  collectionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    rowGap: 18,
  },
  gridItem: {
    marginBottom: 2,
  },
  gridArt: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  gridTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  gridMeta: {
    fontSize: 12.5,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 10,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  likedGradient: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInfo: {
    flex: 1,
    marginLeft: 14,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  heroMeta: {
    fontSize: 13,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 9,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  playlistIconBox: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  playlistImage: {
    width: '100%',
    height: '100%',
  },
  playlistInfo: {
    flex: 1,
    marginLeft: 13,
  },
  playlistTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  playlistMeta: {
    fontSize: 12.5,
  },
  sectionBlock: {
    marginTop: 22,
  },
  sectionHeading: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    paddingHorizontal: 22,
    marginBottom: 10,
  },
  emptyCard: {
    marginHorizontal: 20,
    marginTop: 18,
    paddingVertical: 42,
    paddingHorizontal: 24,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
});
