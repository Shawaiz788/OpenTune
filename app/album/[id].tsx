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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, MoreVertical, Heart, Shuffle, Music2 } from 'lucide-react-native';
import Colors from '../../src/constants/Colors';
import { PlayButton } from '../../src/components/common/PlayButton';
import { TrackRow } from '../../src/components/common/TrackRow';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { Album, Track } from '../../src/types/music';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = width * 0.55;

export default function AlbumScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { playTrack, currentTrack, isPlaying, togglePlayPause, toggleShuffle } = useAudioPlayer();

  const [album, setAlbum] = useState<Album | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  useEffect(() => {
    async function loadAlbumData() {
      if (!id) return;
      setLoading(true);
      try {
        const data = await ytmusic.getAlbum(id as string);
        setAlbum(data);
      } catch (err) {
        console.warn('Failed to load album:', err);
      } finally {
        setLoading(false);
      }
    }
    loadAlbumData();
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  if (!album) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <Text style={styles.errorText}>Album not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const tracks = album.tracks || [];
  const isPlayingAlbum = tracks.some((t) => t.id === currentTrack?.id);

  const handlePlayAll = () => {
    if (isPlayingAlbum) {
      togglePlayPause();
    } else if (tracks.length > 0) {
      playTrack(tracks[0], tracks, 0);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top Navbar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.navIconBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <ChevronLeft size={28} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Album Cover & Header Details */}
        <View style={styles.header}>
          <View style={styles.artworkContainer}>
            {album.thumbnail ? (
              <Image source={{ uri: album.thumbnail }} style={styles.artwork} />
            ) : (
              <View style={[styles.artwork, styles.placeholder]}>
                <Music2 size={48} color={Colors.textSecondary} />
              </View>
            )}
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {album.title}
          </Text>

          {album.artist && (
            <Text style={styles.artist} numberOfLines={1}>
              {album.artist}
            </Text>
          )}

          <Text style={styles.meta}>
            Album {album.year ? `• ${album.year}` : ''} • {tracks.length} song{tracks.length === 1 ? '' : 's'}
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
              isPlaying={isPlayingAlbum && isPlaying}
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
              track={{
                ...track,
                artist: track.artist || album.artist || 'Artist',
                thumbnail: track.thumbnail || album.thumbnail,
              }}
              index={idx}
              showIndex
              playlistContext={tracks.map((t) => ({
                ...t,
                artist: t.artist || album.artist || 'Artist',
                thumbnail: t.thumbnail || album.thumbnail,
              }))}
              onOptionsPress={setSelectedTrackForOptions}
            />
          ))}
        </View>
      </ScrollView>

      {/* Track Options Sheet */}
      <TrackOptionsSheet
        track={selectedTrackForOptions}
        visible={!!selectedTrackForOptions}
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
  artist: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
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
});
