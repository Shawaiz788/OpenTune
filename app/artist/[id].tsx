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
import { ChevronLeft, MoreVertical, Check, Plus, Shuffle } from 'lucide-react-native';
import Colors from '../../src/constants/Colors';
import { PlayButton } from '../../src/components/common/PlayButton';
import { TrackRow } from '../../src/components/common/TrackRow';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { LastFMService } from '../../src/services/lastfm';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { Artist, Track } from '../../src/types/music';

const { width } = Dimensions.get('window');

export default function ArtistScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { playTrack, currentTrack, isPlaying, togglePlayPause, toggleShuffle } = useAudioPlayer();

  const [artist, setArtist] = useState<Artist | null>(null);
  const [lastfmInfo, setLastfmInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  useEffect(() => {
    async function loadArtistData() {
      if (!id) return;
      setLoading(true);
      try {
        const data = await ytmusic.getArtist(id as string);
        setArtist(data);

        if (data?.name) {
          const lfm = await LastFMService.getArtistInfo(data.name);
          setLastfmInfo(lfm);
        }
      } catch (err) {
        console.warn('Failed to load artist:', err);
      } finally {
        setLoading(false);
      }
    }
    loadArtistData();
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.primary} />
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
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Back / Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.navIconBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <ChevronLeft size={28} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.navIconBtn}>
          <MoreVertical size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Artist Header Image */}
        <View style={styles.headerImageContainer}>
          {artist.thumbnail ? (
            <Image source={{ uri: artist.thumbnail }} style={styles.headerImage} />
          ) : (
            <View style={[styles.headerImage, styles.placeholderImage]} />
          )}

          <View style={styles.headerOverlay}>
            <Text style={styles.artistName}>{artist.name}</Text>
            {artist.subscribers && (
              <Text style={styles.listenersText}>{artist.subscribers}</Text>
            )}
          </View>
        </View>

        {/* Action Controls Row */}
        <View style={styles.actionRow}>
          <View style={styles.leftActions}>
            <TouchableOpacity
              style={[styles.followBtn, isFollowing && styles.followingBtn]}
              onPress={() => setIsFollowing(!isFollowing)}
            >
              <Text style={[styles.followText, isFollowing && styles.followingText]}>
                {isFollowing ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.rightActions}>
            <TouchableOpacity onPress={toggleShuffle} style={styles.shuffleBtn}>
              <Shuffle size={24} color={Colors.primary} />
            </TouchableOpacity>

            <PlayButton
              isPlaying={isPlayingArtist && isPlaying}
              onPress={handlePlayAll}
              size={56}
              iconSize={26}
            />
          </View>
        </View>

        {/* Popular Tracks Section */}
        {topSongs.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Popular</Text>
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

        {/* Albums Carousel */}
        {albumItems.length > 0 && (
          <MediaSection title="Albums" items={albumItems} />
        )}

        {/* Singles & EPs Carousel */}
        {singleItems.length > 0 && (
          <MediaSection title="Singles & EPs" items={singleItems} />
        )}

        {/* About & Biography from Last.fm */}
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
    position: 'absolute',
    top: 40,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  headerImageContainer: {
    width: '100%',
    height: 280,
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
    bottom: 16,
    left: 16,
    right: 16,
  },
  artistName: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  listenersText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  followBtn: {
    borderWidth: 1,
    borderColor: Colors.textSecondary,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  followingBtn: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(29, 185, 84, 0.1)',
  },
  followText: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  followingText: {
    color: Colors.primary,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  shuffleBtn: {
    padding: 6,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  aboutSection: {
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  aboutCard: {
    backgroundColor: Colors.backgroundElevated,
    borderRadius: 12,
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
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    color: Colors.textSubdued,
    fontSize: 12,
    marginTop: 2,
  },
});
