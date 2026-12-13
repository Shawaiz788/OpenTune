import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Shuffle, Music2 } from 'lucide-react-native';
import Colors, { Radii } from '../../src/constants/Colors';
import { PlayButton } from '../../src/components/common/PlayButton';
import { TrackRow } from '../../src/components/common/TrackRow';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { AmbientArtworkBackdrop } from '../../src/components/common/AmbientArtworkBackdrop';
import { ytmusic } from '../../src/services/ytmusic';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { usePreferences } from '../../src/context/PreferencesContext';
import { Track } from '../../src/types/music';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = Math.min(width * 0.58, 240);

export default function AlbumScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { theme } = usePreferences();
  const { playTrack, currentTrack, isPlaying, togglePlayPause, toggleShuffle, shuffle } =
    useAudioPlayer();

  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  const { data: album, isLoading: loading } = useQuery({
    queryKey: ['album', id],
    queryFn: () => ytmusic.getAlbum(id as string),
    enabled: !!id,
  });

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.primaryLight} />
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
  const enrichedTracks = tracks.map((t) => ({
    ...t,
    artist: t.artist || album.artist || 'Artist',
    thumbnail: t.thumbnail || album.thumbnail,
    highResThumbnail: t.highResThumbnail || album.thumbnail,
  }));
  const isPlayingAlbum = tracks.some((t) => t.id === currentTrack?.id);

  const handlePlayAll = () => {
    if (isPlayingAlbum) {
      togglePlayPause();
    } else if (enrichedTracks.length > 0) {
      playTrack(enrichedTracks[0], enrichedTracks, 0);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <AmbientArtworkBackdrop
        imageUrl={album.thumbnail}
        intensity="header"
        groundColor={theme.background}
      />

      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.navBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.glassBackBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ChevronLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.artworkContainer}>
              {album.thumbnail ? (
                <Image
                  source={{ uri: album.thumbnail }}
                  style={styles.artwork}
                  contentFit="cover"
                  transition={300}
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={[styles.artwork, styles.placeholder]}>
                  <Music2 size={48} color={Colors.textSecondary} />
                </View>
              )}
            </View>

            <Text style={[styles.eyebrow, { color: theme.textSubdued }]}>
              ALBUM {album.year ? `· ${album.year}` : ''}
            </Text>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
              {album.title}
            </Text>

            {album.artist && (
              <Text style={[styles.artist, { color: theme.text }]} numberOfLines={1}>
                {album.artist}
              </Text>
            )}

            <Text style={[styles.meta, { color: theme.textSecondary }]}>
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
              isPlaying={isPlayingAlbum && isPlaying}
              onPress={handlePlayAll}
              size={56}
              iconSize={24}
            />
          </View>

          <View style={styles.trackList}>
            {enrichedTracks.map((track, idx) => (
              <TrackRow
                key={`${track.id}_${idx}`}
                track={track}
                index={idx}
                showIndex
                playlistContext={enrichedTracks}
                onOptionsPress={setSelectedTrackForOptions}
              />
            ))}
          </View>
        </ScrollView>

        <TrackOptionsSheet
          track={selectedTrackForOptions}
          visible={!!selectedTrackForOptions}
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
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  glassBackBtn: {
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
  artist: {
    color: Colors.text,
    fontSize: 15.5,
    fontWeight: '700',
    marginBottom: 4,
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
});
