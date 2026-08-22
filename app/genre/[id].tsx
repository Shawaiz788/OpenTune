import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft } from 'lucide-react-native';
import Colors from '../../src/constants/Colors';
import { GENRE_CATEGORIES, GenreCategory } from '../../src/constants/Genres';
import { TrackRow } from '../../src/components/common/TrackRow';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { Track, Playlist } from '../../src/types/music';

export default function GenreScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();

  const genre: GenreCategory | undefined = GENRE_CATEGORIES.find((g) => g.id === id);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  useEffect(() => {
    async function loadGenreData() {
      if (!genre) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [songsRes, playlistsRes] = await Promise.all([
          ytmusic.search(genre.query, 'songs'),
          ytmusic.search(`${genre.title} playlist`, 'playlists'),
        ]);

        setTracks((songsRes.results || []) as Track[]);
        setPlaylists((playlistsRes.results || []) as Playlist[]);
      } catch (err) {
        console.warn('Failed to load genre:', err);
      } finally {
        setLoading(false);
      }
    }
    loadGenreData();
  }, [genre]);

  if (!genre) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <Text style={styles.errorText}>Category not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const playlistItems: MediaSectionItem[] = playlists.map((p) => ({
    id: p.id || p.playlistId || '',
    title: p.title,
    subtitle: p.author || 'Playlist',
    imageUrl: p.thumbnail,
    onPress: () => {
      const pId = p.playlistId || p.id;
      if (pId) router.push(`/playlist/${pId}` as any);
    },
  }));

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
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Genre Gradient Banner */}
        <LinearGradient
          colors={genre.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.banner}
        >
          <Text style={styles.bannerTitle}>{genre.title}</Text>
        </LinearGradient>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <>
            {/* Top Playlists in Genre */}
            {playlistItems.length > 0 && (
              <View style={styles.section}>
                <MediaSection
                  title={`Popular ${genre.title} Playlists`}
                  items={playlistItems}
                />
              </View>
            )}

            {/* Popular Tracks in Genre */}
            {tracks.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Top {genre.title} Tracks</Text>
                {tracks.slice(0, 15).map((track, idx) => (
                  <TrackRow
                    key={`${track.id}_${idx}`}
                    track={track}
                    index={idx}
                    showIndex
                    playlistContext={tracks}
                    onOptionsPress={setSelectedTrackForOptions}
                  />
                ))}
              </View>
            )}
          </>
        )}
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
  navBar: {
    position: 'absolute',
    top: 40,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 16,
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  banner: {
    height: 200,
    justifyContent: 'flex-end',
    padding: 20,
    paddingBottom: 24,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  loadingContainer: {
    paddingVertical: 60,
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
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
});
