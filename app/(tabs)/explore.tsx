/**
 * New / Explore Screen — Editorial layout inspired by Square's NewScreen:
 * - Strictly neutral ground (zero static purple wash)
 * - Peeking 16:10 Hero Release cards with tag, title & artist ABOVE the artwork
 * - 4-track horizontal SongPages separated by crisp hairlines
 * - Curated Playlist & Album shelves
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { MoreHorizontal, Music2 } from 'lucide-react-native';
import { usePreferences } from '../../src/context/PreferencesContext';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { DiscoveryService } from '../../src/services/discovery';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { ScalePressable } from '../../src/components/common/ScalePressable';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { Track } from '../../src/types/music';

const { width } = Dimensions.get('window');
const HERO_WIDTH = Math.min(width - 64, 340);
const SONG_PAGE_WIDTH = Math.min(width - 52, 340);

export default function ExploreScreen() {
  const router = useRouter();
  const { theme } = usePreferences();
  const { playTrack, currentTrack } = useAudioPlayer();
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['exploreNew'],
    queryFn: async () => {
      const [albums, freshTracks, playlists] = await Promise.all([
        DiscoveryService.getNewReleases(),
        DiscoveryService.getFreshTracks(),
        DiscoveryService.getFeaturedPlaylists(),
      ]);
      return { albums, freshTracks, playlists };
    },
  });

  const albums = data?.albums || [];
  const freshTracks = data?.freshTracks || [];
  const playlists = data?.playlists || [];

  // Group fresh tracks into 4-row horizontal pages (Square SongPages)
  const songPages: Track[][] = [];
  for (let i = 0; i < freshTracks.length; i += 4) {
    songPages.push(freshTracks.slice(i, i + 4));
  }

  const playlistItems: MediaSectionItem[] = playlists.map((p) => ({
    id: p.id || p.playlistId || '',
    title: p.title,
    subtitle: p.author || 'Playlist',
    imageUrl: p.thumbnail,
    onPress: () => {
      const id = p.playlistId || p.id;
      if (id) router.push(`/playlist/${id}` as any);
    },
  }));

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={theme.accent}
          />
        }
      >
        {/* Square-aligned Editorial Tab Header */}
        <View style={styles.header}>
          <Text style={[styles.overline, { color: theme.textSubdued }]}>FRESH RELEASES</Text>
          <Text style={[styles.title, { color: theme.text }]}>New</Text>
        </View>

        {isLoading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : (
          <>
            {/* Editorial Peeking Hero Pager (text sits ABOVE 16:10 artwork) */}
            {albums.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.heroRow}
                decelerationRate="fast"
                snapToInterval={HERO_WIDTH + 14}
              >
                {albums.slice(0, 8).map((album, idx) => (
                  <ScalePressable
                    key={`${album.id}_${idx}`}
                    style={[styles.heroCard, { width: HERO_WIDTH }]}
                    onPress={() => {
                      const id = album.browseId || album.id;
                      if (id) router.push(`/album/${id}` as any);
                    }}
                    scaleTo={0.97}
                  >
                    <Text style={[styles.heroTag, { color: theme.accent }]}>
                      NEW RELEASE {album.year ? `· ${album.year}` : ''}
                    </Text>
                    <Text style={[styles.heroTitle, { color: theme.text }]} numberOfLines={1}>
                      {album.title}
                    </Text>
                    <Text
                      style={[styles.heroArtist, { color: theme.textSecondary }]}
                      numberOfLines={1}
                    >
                      {album.artist || 'Featured Album'}
                    </Text>

                    <View
                      style={[
                        styles.heroArtWrap,
                        {
                          borderRadius: theme.cardRadius,
                          backgroundColor: theme.surfaceRaised,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      {album.thumbnail ? (
                        <Image
                          source={{ uri: album.thumbnail }}
                          style={styles.heroArt}
                          contentFit="cover"
                          transition={260}
                          cachePolicy="memory-disk"
                        />
                      ) : (
                        <View style={styles.placeholder}>
                          <Music2 size={36} color={theme.textSubdued} />
                        </View>
                      )}
                    </View>
                  </ScalePressable>
                ))}
              </ScrollView>
            )}

            {/* 4-Track Horizontal SongPages */}
            {songPages.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionHeading, { color: theme.text }]}>
                  Latest songs
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pagesRow}
                  decelerationRate="fast"
                  snapToInterval={SONG_PAGE_WIDTH + 14}
                >
                  {songPages.map((pageTracks, pIdx) => (
                    <View
                      key={`page_${pIdx}`}
                      style={[styles.songPage, { width: SONG_PAGE_WIDTH }]}
                    >
                      {pageTracks.map((track, tIdx) => {
                        const globalIndex = pIdx * 4 + tIdx;
                        const active = currentTrack?.id === track.id;
                        return (
                          <View key={`${track.id}_${globalIndex}`}>
                            <TouchableOpacity
                              style={styles.pageTrackRow}
                              onPress={() => playTrack(track, freshTracks, globalIndex)}
                              activeOpacity={0.7}
                            >
                              {track.thumbnail ? (
                                <Image
                                  source={{ uri: track.thumbnail }}
                                  style={[styles.pageThumb, { borderRadius: 8 }]}
                                  contentFit="cover"
                                  cachePolicy="memory-disk"
                                />
                              ) : (
                                <View
                                  style={[
                                    styles.pageThumb,
                                    styles.placeholder,
                                    { borderRadius: 8, backgroundColor: theme.surfaceRaised },
                                  ]}
                                >
                                  <Music2 size={16} color={theme.textSubdued} />
                                </View>
                              )}

                              <View style={styles.pageTrackMeta}>
                                <Text
                                  style={[
                                    styles.pageTrackTitle,
                                    { color: active ? theme.accent : theme.text },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {track.title}
                                </Text>
                                <Text
                                  style={[
                                    styles.pageTrackArtist,
                                    { color: theme.textSecondary },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {track.artist}
                                </Text>
                              </View>

                              <TouchableOpacity
                                onPress={() => setSelectedTrack(track)}
                                style={styles.moreBtn}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <MoreHorizontal size={18} color={theme.textSecondary} />
                              </TouchableOpacity>
                            </TouchableOpacity>
                            {tIdx < pageTracks.length - 1 && (
                              <View
                                style={[
                                  styles.hairline,
                                  { backgroundColor: theme.divider },
                                ]}
                              />
                            )}
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {playlistItems.length > 0 && (
              <MediaSection
                title="Curated for right now"
                items={playlistItems}
                cardSize={148}
              />
            )}
          </>
        )}
      </ScrollView>

      <TrackOptionsSheet
        track={selectedTrack}
        visible={!!selectedTrack}
        onClose={() => setSelectedTrack(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: 165,
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 14,
  },
  overline: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1.1,
  },
  loader: {
    paddingVertical: 100,
    alignItems: 'center',
  },
  heroRow: {
    paddingHorizontal: 20,
    gap: 14,
    paddingBottom: 10,
  },
  heroCard: {
    marginBottom: 8,
  },
  heroTag: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.0,
    marginBottom: 3,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroArtist: {
    fontSize: 14.5,
    fontWeight: '500',
    marginTop: 1,
    marginBottom: 10,
  },
  heroArtWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
  },
  heroArt: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginTop: 22,
    marginBottom: 24,
  },
  sectionHeading: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    paddingHorizontal: 22,
    marginBottom: 12,
  },
  pagesRow: {
    paddingHorizontal: 20,
    gap: 14,
  },
  songPage: {
    gap: 0,
  },
  pageTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  pageThumb: {
    width: 48,
    height: 48,
  },
  pageTrackMeta: {
    flex: 1,
    marginLeft: 13,
    marginRight: 8,
  },
  pageTrackTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.15,
    marginBottom: 2,
  },
  pageTrackArtist: {
    fontSize: 12.5,
  },
  moreBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 61,
  },
});
