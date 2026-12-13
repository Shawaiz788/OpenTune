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
import Colors, { Radii } from '../../src/constants/Colors';
import { GENRE_CATEGORIES, GenreCategory } from '../../src/constants/Genres';
import { TrackRow } from '../../src/components/common/TrackRow';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { usePreferences } from '../../src/context/PreferencesContext';
import { Track, Playlist } from '../../src/types/music';

export default function GenreScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { theme } = usePreferences();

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
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.floatingNav} edges={['top']}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.navIconBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </SafeAreaView>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[genre.gradient[0], genre.gradient[1], theme.background]}
          locations={[0, 0.55, 1]}
          style={styles.banner}
        >
          <Text style={styles.eyebrow}>MOOD & GENRE</Text>
          <Text style={styles.bannerTitle}>{genre.title}</Text>
        </LinearGradient>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primaryLight} />
          </View>
        ) : (
          <>
            {playlistItems.length > 0 && (
              <View style={styles.section}>
                <MediaSection
                  title={`Popular ${genre.title} Playlists`}
                  subtitle="Curated"
                  items={playlistItems}
                />
              </View>
            )}

            {tracks.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Top {genre.title} Tracks
                </Text>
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

      <TrackOptionsSheet
        track={selectedTrackForOptions}
        visible={!!selectedTrackForOptions}
        onClose={() => setSelectedTrackForOptions(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  floatingNav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  navIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(10, 10, 12, 0.45)',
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
  banner: {
    height: 230,
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  eyebrow: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    marginBottom: 4,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -1,
  },
  loadingContainer: {
    paddingVertical: 70,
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
  section: {
    marginTop: 14,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
});
