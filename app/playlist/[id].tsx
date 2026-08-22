import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, MoreVertical, Heart, Shuffle, ListMusic, Trash2 } from 'lucide-react-native';
import Colors from '../../src/constants/Colors';
import { PlayButton } from '../../src/components/common/PlayButton';
import { TrackRow } from '../../src/components/common/TrackRow';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { useLibrary } from '../../src/context/LibraryContext';
import { Playlist, Track } from '../../src/types/music';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = width * 0.55;

export default function PlaylistScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { playTrack, currentTrack, isPlaying, togglePlayPause, toggleShuffle } = useAudioPlayer();
  const { likedTracks, customPlaylists, deletePlaylist, removeTrackFromPlaylist } = useLibrary();

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  const isLikedSongs = id === 'liked';
  const isCustom = typeof id === 'string' && id.startsWith('custom_');

  useEffect(() => {
    async function loadPlaylistData() {
      if (!id) return;

      if (isLikedSongs) {
        setPlaylist({
          id: 'liked',
          playlistId: 'liked',
          title: 'Liked Songs',
          description: 'Your collection of favorite tracks',
          author: 'You',
          trackCount: likedTracks.length,
          tracks: likedTracks,
        });
        setLoading(false);
        return;
      }

      setLoading(true);

      if (isCustom) {
        const found = customPlaylists.find((p) => p.id === id || p.playlistId === id);
        setPlaylist(found || null);
        setLoading(false);
      } else {
        try {
          const data = await ytmusic.getPlaylist(id as string);
          setPlaylist(data);
        } catch (err) {
          console.warn('Failed to load playlist:', err);
        } finally {
          setLoading(false);
        }
      }
    }
    loadPlaylistData();
  }, [id, isLikedSongs, isCustom, customPlaylists, likedTracks]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.primary} />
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

  const tracks = playlist.tracks || [];
  const isPlayingPlaylist = tracks.some((t) => t.id === currentTrack?.id);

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
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Navbar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.navIconBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <ChevronLeft size={28} color="#FFFFFF" />
        </TouchableOpacity>

        {isCustom && (
          <TouchableOpacity
            onPress={handleDeleteCustomPlaylist}
            style={styles.navIconBtn}
          >
            <Trash2 size={20} color={Colors.error} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover & Details */}
        <View style={styles.header}>
          <View style={styles.artworkContainer}>
            {isLikedSongs ? (
              <LinearGradient
                colors={['#450af5', '#8e8ee5']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.artwork, styles.likedGradient]}
              >
                <Heart size={64} color="#FFFFFF" fill="#FFFFFF" />
              </LinearGradient>
            ) : playlist.thumbnail ? (
              <Image source={{ uri: playlist.thumbnail }} style={styles.artwork} />
            ) : (
              <View style={[styles.artwork, styles.placeholder]}>
                <ListMusic size={52} color={Colors.textSecondary} />
              </View>
            )}
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {playlist.title}
          </Text>

          {playlist.description ? (
            <Text style={styles.description} numberOfLines={2}>
              {playlist.description}
            </Text>
          ) : null}

          <Text style={styles.meta}>
            {playlist.author ? `By ${playlist.author} • ` : ''}
            {tracks.length} song{tracks.length === 1 ? '' : 's'}
          </Text>
        </View>

        {/* Action Controls Row */}
        <View style={styles.actionRow}>
          <View style={styles.leftActions}>
            <TouchableOpacity style={styles.iconBtn}>
              <Heart size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn}>
              <MoreVertical size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.rightActions}>
            <TouchableOpacity onPress={toggleShuffle} style={styles.shuffleBtn}>
              <Shuffle size={24} color={Colors.primary} />
            </TouchableOpacity>

            <PlayButton
              isPlaying={isPlayingPlaylist && isPlaying}
              onPress={handlePlayAll}
              size={56}
              iconSize={26}
            />
          </View>
        </View>

        {/* Track List */}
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
                  ? 'No liked songs yet.\nTap the heart icon on any song to add it here.'
                  : 'No songs in this playlist yet'}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Track Options Sheet */}
      <TrackOptionsSheet
        track={selectedTrackForOptions}
        visible={!!selectedTrackForOptions}
        playlistId={isCustom ? (playlist.id || (id as string)) : undefined}
        onRemoveFromPlaylist={() => {
          if (isCustom && playlist.id) {
            const updated = customPlaylists.find((p) => p.id === playlist.id || p.playlistId === playlist.id);
            if (updated) setPlaylist(updated);
          }
        }}
        onClose={() => setSelectedTrackForOptions(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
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
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  backBtnText: {
    color: '#000',
    fontWeight: '700',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  navIconBtn: {
    padding: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  artworkContainer: {
    marginBottom: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  artwork: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: 8,
    backgroundColor: Colors.cardHover,
  },
  likedGradient: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '800',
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
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconBtn: {
    padding: 6,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  shuffleBtn: {
    padding: 6,
  },
  trackList: {
    paddingTop: 8,
  },
  emptyTracks: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
});
