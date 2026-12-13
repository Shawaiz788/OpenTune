import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Shuffle } from 'lucide-react-native';
import Colors, { Radii } from '../../src/constants/Colors';
import { PlayButton } from '../../src/components/common/PlayButton';
import { TrackRow } from '../../src/components/common/TrackRow';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { LastFMService } from '../../src/services/lastfm';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { usePreferences } from '../../src/context/PreferencesContext';
import { Track } from '../../src/types/music';

export default function ArtistScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { theme } = usePreferences();
  const { playTrack, currentTrack, isPlaying, togglePlayPause, toggleShuffle, shuffle } =
    useAudioPlayer();

  const [isFollowing, setIsFollowing] = useState(false);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  const { data: artistData, isLoading: loading } = useQuery({
    queryKey: ['artist', id],
    queryFn: async () => {
      const data = await ytmusic.getArtist(id as string);
      let lfm = null;
      if (data?.name) {
        lfm = await LastFMService.getArtistInfo(data.name);
      }
      return { artist: data, lastfmInfo: lfm };
    },
    enabled: !!id,
  });

  const artist = artistData?.artist || null;
  const lastfmInfo = artistData?.lastfmInfo || null;

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.primaryLight} />
      </SafeAreaView>
    );
  }

  if (!artist) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <Text style={styles.errorText}>Artist not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const topSongs = artist.topSongs || [];
  const isPlayingArtist = topSongs.some((t) => t.id === currentTrack?.id);

  const handlePlayAll = () => {
    if (isPlayingArtist) {
      togglePlayPause();
    } else if (topSongs.length > 0) {
      playTrack(topSongs[0], topSongs, 0);
    }
  };

  const albumItems: MediaSectionItem[] = (artist.albums || []).map((al) => ({
    id: al.id || al.browseId || '',
    title: al.title,
    subtitle: al.year ? `${al.year} • Album` : 'Album',
    imageUrl: al.thumbnail,
    onPress: () => {
      const albumId = al.browseId || al.id;
      if (albumId) router.push(`/album/${albumId}` as any);
    },
  }));

  const singleItems: MediaSectionItem[] = (artist.singles || []).map((s) => ({
    id: s.id || s.browseId || '',
    title: s.title,
    subtitle: s.year ? `${s.year} • Single` : 'Single',
    imageUrl: s.thumbnail,
    onPress: () => {
      const singleId = s.browseId || s.id;
      if (singleId) router.push(`/album/${singleId}` as any);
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
        {/* Full-bleed editorial hero portrait with seamless fade into #0A0A0C */}
        <View style={styles.headerImageContainer}>
          {artist.thumbnail ? (
            <Image
              source={{ uri: artist.thumbnail }}
              style={styles.headerImage}
              contentFit="cover"
              transition={350}
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={[styles.headerImage, styles.placeholderImage]} />
          )}

          <LinearGradient
            colors={['rgba(10, 10, 12, 0.15)', 'rgba(10, 10, 12, 0.45)', theme.background]}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.headerOverlay}>
            <Text style={[styles.eyebrow, { color: 'rgba(255,255,255,0.75)' }]}>ARTIST</Text>
            <Text style={styles.artistName}>{artist.name}</Text>
            {artist.subscribers && (
              <Text style={styles.listenersText}>{artist.subscribers}</Text>
            )}
          </View>
        </View>

        {/* Action Row */}
        <View style={styles.actionRow}>
          <View style={styles.leftActions}>
            <TouchableOpacity
              style={[styles.followBtn, isFollowing && styles.followingBtn]}
              onPress={() => setIsFollowing(!isFollowing)}
              activeOpacity={0.75}
            >
              <Text style={[styles.followText, isFollowing && styles.followingText]}>
                {isFollowing ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={toggleShuffle}
              style={[styles.shuffleCircle, shuffle && styles.shuffleActive]}
            >
              <Shuffle
                size={18}
                color={shuffle ? Colors.primaryLight : Colors.text}
              />
            </TouchableOpacity>
          </View>

          <PlayButton
            isPlaying={isPlayingArtist && isPlaying}
            onPress={handlePlayAll}
            size={56}
            iconSize={24}
          />
        </View>

        {topSongs.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Popular Tracks</Text>
            {topSongs.slice(0, 10).map((track, idx) => (
              <TrackRow
                key={`${track.id}_${idx}`}
                track={track}
                index={idx}
                showIndex
                playlistContext={topSongs}
                onOptionsPress={setSelectedTrackForOptions}
              />
            ))}
          </View>
        )}

        {albumItems.length > 0 && <MediaSection title="Albums" items={albumItems} />}

        {singleItems.length > 0 && (
          <MediaSection title="Singles & EPs" items={singleItems} />
        )}

        {(lastfmInfo?.bio || artist.description) && (
          <View style={styles.aboutSection}>
            <Text style={styles.sectionTitle}>About</Text>
            <View style={styles.aboutCard}>
              <Text style={styles.aboutBio} numberOfLines={8}>
                {lastfmInfo?.bio || artist.description}
              </Text>

              {lastfmInfo?.listeners && (
                <View style={styles.statsRow}>
                  <Text style={styles.statNumber}>
                    {parseInt(lastfmInfo.listeners, 10).toLocaleString()}
                  </Text>
                  <Text style={styles.statLabel}>Monthly Listeners</Text>
                </View>
              )}
            </View>
          </View>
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
    backgroundColor: 'rgba(10, 10, 12, 0.56)',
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
  headerImageContainer: {
    width: '100%',
    height: 340,
    position: 'relative',
    backgroundColor: Colors.cardHover,
  },
  headerImage: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    backgroundColor: Colors.cardHover,
  },
  headerOverlay: {
    position: 'absolute',
    bottom: 18,
    left: 20,
    right: 20,
  },
  eyebrow: {
    color: Colors.primaryLight,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    marginBottom: 4,
  },
  artistName: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -1.1,
  },
  listenersText: {
    color: Colors.textSecondary,
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  followBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassSpecular,
    backgroundColor: Colors.glassSurface,
    borderRadius: Radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  followingBtn: {
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primarySoft,
  },
  followText: {
    color: Colors.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  followingText: {
    color: Colors.primaryLight,
  },
  shuffleCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.glassSurface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primaryGlow,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  aboutSection: {
    paddingHorizontal: 18,
    marginBottom: 28,
  },
  aboutCard: {
    backgroundColor: Colors.glassSurface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    borderRadius: 20,
    padding: 18,
  },
  aboutBio: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 22,
  },
  statsRow: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.divider,
  },
  statNumber: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statLabel: {
    color: Colors.textSubdued,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
});
