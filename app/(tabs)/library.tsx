import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Plus, Heart, Search, ListMusic, User, Music2 } from 'lucide-react-native';
import Colors from '../../src/constants/Colors';
import { useLibrary } from '../../src/context/LibraryContext';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { CreatePlaylistModal } from '../../src/components/library/CreatePlaylistModal';
import { TrackRow } from '../../src/components/common/TrackRow';

type LibraryFilter = 'all' | 'playlists' | 'artists' | 'recent';

export default function LibraryScreen() {
  const router = useRouter();
  const { likedTracks, customPlaylists, recentlyPlayed } = useLibrary();
  const { playTrack } = useAudioPlayer();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const handlePlayLikedSongs = () => {
    if (likedTracks.length > 0) {
      playTrack(likedTracks[0], likedTracks, 0);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <User size={18} color="#000000" />
          </View>
          <Text style={styles.headerTitle}>Your Library</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setShowCreateModal(true)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Plus size={26} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Pills */}
      <View style={styles.pillsRow}>
        <TouchableOpacity
          style={[styles.pill, filter === 'all' && styles.activePill]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.pillText, filter === 'all' && styles.activePillText]}>
            All
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pill, filter === 'playlists' && styles.activePill]}
          onPress={() => setFilter('playlists')}
        >
          <Text
            style={[
              styles.pillText,
              filter === 'playlists' && styles.activePillText,
            ]}
          >
            Playlists
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pill, filter === 'recent' && styles.activePill]}
          onPress={() => setFilter('recent')}
        >
          <Text
            style={[
              styles.pillText,
              filter === 'recent' && styles.activePillText,
            ]}
          >
            Recent History
          </Text>
        </TouchableOpacity>
      </View>

      {/* Library Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Pinned Liked Songs Card */}
        {(filter === 'all' || filter === 'playlists') && (
          <TouchableOpacity
            style={styles.likedSongsCard}
            onPress={handlePlayLikedSongs}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#450af5', '#8e8ee5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.likedGradient}
            >
              <Heart size={28} color="#FFFFFF" fill="#FFFFFF" />
            </LinearGradient>

            <View style={styles.likedInfo}>
              <Text style={styles.likedTitle}>Liked Songs</Text>
              <Text style={styles.likedCount}>
                Playlist • {likedTracks.length} song{likedTracks.length === 1 ? '' : 's'}
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Custom Playlists */}
        {(filter === 'all' || filter === 'playlists') &&
          customPlaylists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              style={styles.playlistRow}
              onPress={() => router.push(`/playlist/${pl.id}` as any)}
              activeOpacity={0.7}
            >
              <View style={styles.playlistIconBox}>
                {pl.thumbnail ? (
                  <Image source={{ uri: pl.thumbnail }} style={styles.playlistImage} />
                ) : (
                  <ListMusic size={26} color={Colors.textSecondary} />
                )}
              </View>

              <View style={styles.playlistInfo}>
                <Text style={styles.playlistTitle} numberOfLines={1}>
                  {pl.title}
                </Text>
                <Text style={styles.playlistMeta}>
                  Playlist • {pl.trackCount || 0} tracks
                </Text>
              </View>
            </TouchableOpacity>
          ))}

        {/* Recently Played History */}
        {(filter === 'all' || filter === 'recent') && recentlyPlayed.length > 0 && (
          <View style={styles.recentSection}>
            <Text style={styles.recentSectionTitle}>Recently Played</Text>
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

        {likedTracks.length === 0 &&
          customPlaylists.length === 0 &&
          recentlyPlayed.length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>Your Library is empty</Text>
              <Text style={styles.emptySubtitle}>
                Like songs or create playlists to build your collection!
              </Text>
              <TouchableOpacity
                style={styles.createFirstBtn}
                onPress={() => setShowCreateModal(true)}
              >
                <Text style={styles.createFirstBtnText}>Create Playlist</Text>
              </TouchableOpacity>
            </View>
          )}
      </ScrollView>

      {/* Create Playlist Dialog Modal */}
      <CreatePlaylistModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(id) => router.push(`/playlist/${id}` as any)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#35C759',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    padding: 6,
  },
  pillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pill: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginRight: 8,
  },
  activePill: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  activePillText: {
    color: '#000000',
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 130,
  },
  likedSongsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 8,
  },
  likedGradient: {
    width: 64,
    height: 64,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likedInfo: {
    flex: 1,
    marginLeft: 14,
  },
  likedTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  likedCount: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  playlistIconBox: {
    width: 64,
    height: 64,
    borderRadius: 6,
    backgroundColor: Colors.backgroundElevated,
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
    marginLeft: 14,
  },
  playlistTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  playlistMeta: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  recentSection: {
    marginTop: 20,
  },
  recentSectionTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  emptyContainer: {
    paddingVertical: 80,
    alignItems: 'center',
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  createFirstBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  createFirstBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
});
