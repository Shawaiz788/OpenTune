import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronLeft,
  Heart,
  Shuffle,
  ListMusic,
  Trash2,
  Search,
  ArrowUpDown,
} from 'lucide-react-native';
import Colors, { Radii } from '../../src/constants/Colors';
import { PlayButton } from '../../src/components/common/PlayButton';
import { TrackRow } from '../../src/components/common/TrackRow';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { AmbientArtworkBackdrop } from '../../src/components/common/AmbientArtworkBackdrop';
import { ArtworkImage } from '../../src/components/common/ArtworkImage';
import { ytmusic } from '../../src/services/ytmusic';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { useLibrary } from '../../src/context/LibraryContext';
import { usePreferences } from '../../src/context/PreferencesContext';
import { Playlist, Track } from '../../src/types/music';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = Math.min(width * 0.56, 236);

export default function PlaylistScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { theme } = usePreferences();
  const { playTrack, currentTrack, isPlaying, togglePlayPause, toggleShuffle, shuffle } =
    useAudioPlayer();
  const { likedTracks, customPlaylists, deletePlaylist } = useLibrary();

  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'artist'>('default');

  const isLikedSongs = id === 'liked';
  const isCustom = typeof id === 'string' && id.startsWith('custom_');

  const { data: remotePlaylist, isLoading: remoteLoading } = useQuery({
    queryKey: ['playlist', id],
    queryFn: () => ytmusic.getPlaylist(id as string),
    enabled: !isLikedSongs && !isCustom && !!id,
  });

  const playlist: Playlist | null = isLikedSongs
    ? {
        id: 'liked',
        playlistId: 'liked',
        title: 'Liked Songs',
        description: 'Your personal collection of favorites',
        author: 'You',
        trackCount: likedTracks.length,
        tracks: likedTracks,
      }
    : isCustom
    ? customPlaylists.find((p) => p.id === id || p.playlistId === id) || null
    : remotePlaylist || null;

  const loading = !isLikedSongs && !isCustom && remoteLoading;

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.primaryLight} />
      </SafeAreaView>
    );
  }

  if (!playlist) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <Text style={styles.errorText}>Playlist not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const rawTracks = playlist.tracks || [];
  const tracks = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = q
      ? rawTracks.filter(
          (t) =>
            (t.title || '').toLowerCase().includes(q) ||
            (t.artist || '').toLowerCase().includes(q)
        )
      : rawTracks;
    if (sortBy === 'title') {
      return [...filtered].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }
    if (sortBy === 'artist') {
      return [...filtered].sort((a, b) => (a.artist || '').localeCompare(b.artist || ''));
    }
    return filtered;
  }, [rawTracks, searchTerm, sortBy]);
  const isPlayingPlaylist = rawTracks.some((t) => t.id === currentTrack?.id);

  const cycleSort = () => {
    setSortBy((prev) => (prev === 'default' ? 'title' : prev === 'title' ? 'artist' : 'default'));
  };

  const handlePlayAll = () => {
    if (isPlayingPlaylist) {
      togglePlayPause();
    } else if (tracks.length > 0) {
      playTrack(tracks[0], tracks, 0);
    }
  };

  const handleDeleteCustomPlaylist = async () => {
    Alert.alert('Delete Playlist', 'Are you sure you want to delete this playlist?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (playlist.id) {
            await deletePlaylist(playlist.id);
            router.back();
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <AmbientArtworkBackdrop
        imageUrl={playlist.thumbnail || tracks[0]?.thumbnail}
        intensity="header"
        groundColor={theme.background}
      />

      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.navBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.glassIconBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ChevronLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>

          {isCustom && (
            <TouchableOpacity
              onPress={handleDeleteCustomPlaylist}
              style={styles.glassIconBtn}
            >
              <Trash2 size={18} color={Colors.error} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.artworkContainer}>
              {isLikedSongs ? (
                <LinearGradient
                  colors={Colors.likedGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.artwork, styles.likedGradient]}
                >
                  <Heart size={64} color="#FFFFFF" fill="#FFFFFF" />
                </LinearGradient>
              ) : playlist.thumbnail ? (
                <ArtworkImage
                  uri={playlist.thumbnail}
                  title={playlist.title}
                  size={ARTWORK_SIZE}
                  borderRadius={theme.cardRadius}
                  style={styles.artwork}
                />
              ) : (
                <View style={[styles.artwork, styles.placeholder]}>
                  <ListMusic size={52} color={Colors.textSecondary} />
                </View>
              )}
            </View>

            <Text style={[styles.eyebrow, { color: theme.textSubdued }]}>PLAYLIST</Text>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
              {playlist.title}
            </Text>

            {playlist.description ? (
              <Text style={[styles.description, { color: theme.textSecondary }]} numberOfLines={2}>
                {playlist.description}
              </Text>
            ) : null}

            <Text style={[styles.meta, { color: theme.textSecondary }]}>
              {playlist.author ? `By ${playlist.author} · ` : ''}
              {tracks.length} track{tracks.length === 1 ? '' : 's'}
            </Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              onPress={toggleShuffle}
              style={[styles.shufflePill, shuffle && styles.shufflePillActive]}
            >
              <Shuffle
                size={17}
                color={shuffle ? Colors.primaryLight : Colors.text}
              />
              <Text style={[styles.shuffleText, shuffle && { color: Colors.primaryLight }]}>
                Shuffle
              </Text>
            </TouchableOpacity>

            <PlayButton
              isPlaying={isPlayingPlaylist && isPlaying}
              onPress={handlePlayAll}
              size={56}
              iconSize={24}
            />
          </View>

          {/* In-Playlist Filter & Sort Bar (Square PlaylistScreen UX) */}
          {rawTracks.length > 3 && (
            <View style={styles.filterBarRow}>
              <View
                style={[
                  styles.inlineSearch,
                  {
                    backgroundColor: theme.cardSurface,
                    borderColor: theme.border,
                    borderRadius: theme.tileRadius,
                  },
                ]}
              >
                <Search size={15} color={theme.textSubdued} />
                <TextInput
                  style={[styles.inlineSearchInput, { color: theme.text }]}
                  value={searchTerm}
                  onChangeText={setSearchTerm}
                  placeholder="Find in playlist..."
                  placeholderTextColor={theme.textSubdued}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.sortBtn,
                  {
                    backgroundColor: theme.cardSurface,
                    borderColor: theme.border,
                    borderRadius: theme.tileRadius,
                  },
                ]}
                onPress={cycleSort}
                activeOpacity={0.75}
              >
                <ArrowUpDown size={14} color={theme.accent} />
                <Text style={[styles.sortBtnText, { color: theme.text }]}>
                  {sortBy === 'default' ? 'Order' : sortBy === 'title' ? 'Title' : 'Artist'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.trackList}>
            {tracks.map((track, idx) => (
              <TrackRow
                key={`${track.id}_${idx}`}
                track={track}
                index={idx}
                showIndex
                playlistContext={tracks}
                onOptionsPress={setSelectedTrackForOptions}
              />
            ))}

            {tracks.length === 0 && (
              <View style={styles.emptyTracks}>
                <Text style={styles.emptyText}>
                  {isLikedSongs
                    ? 'No liked songs yet.\nTap the heart icon on any song to save it here.'
                    : 'No songs in this playlist yet.'}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <TrackOptionsSheet
          track={selectedTrackForOptions}
          visible={!!selectedTrackForOptions}
          playlistId={isCustom ? playlist.id || (id as string) : undefined}
          onRemoveFromPlaylist={() => {}}
          onClose={() => setSelectedTrackForOptions(null)}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: Colors.text,
    fontSize: 16,
    marginBottom: 16,
  },
  backBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  backBtnText: {
    color: '#0A0A0C',
    fontWeight: '700',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  glassIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.glassSurfaceStrong,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassSpecular,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 14,
  },
  artworkContainer: {
    marginBottom: 20,
    borderRadius: 22,
    elevation: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.55,
    shadowRadius: 22,
  },
  artwork: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: 22,
    backgroundColor: Colors.cardHover,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  likedGradient: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    color: Colors.primaryLight,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  title: {
    color: Colors.text,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.6,
    textAlign: 'center',
    marginBottom: 6,
  },
  description: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 6,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  shufflePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    backgroundColor: Colors.glassSurface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
  },
  shufflePillActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primaryGlow,
  },
  shuffleText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  trackList: {
    paddingTop: 6,
  },
  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginBottom: 10,
    gap: 8,
  },
  inlineSearch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  inlineSearchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sortBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyTracks: {
    paddingVertical: 44,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },
});
