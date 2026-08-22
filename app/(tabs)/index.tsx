import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Colors from '../../src/constants/Colors';
import { GreetingHeader } from '../../src/components/home/GreetingHeader';
import { QuickPicksGrid } from '../../src/components/home/QuickPicksGrid';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { DiscoveryService } from '../../src/services/discovery';
import { ytmusic } from '../../src/services/ytmusic';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { Track } from '../../src/types/music';

export default function HomeScreen() {
  const router = useRouter();
  const { playTrack } = useAudioPlayer();

  const [activeFilter, setActiveFilter] = useState<'all' | 'music' | 'podcasts'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [quickPicks, setQuickPicks] = useState<Track[]>([]);
  const [trendingTracks, setTrendingTracks] = useState<Track[]>([]);
  const [popularArtists, setPopularArtists] = useState<any[]>([]);
  const [featuredPlaylists, setFeaturedPlaylists] = useState<any[]>([]);

  const loadHomeData = useCallback(async () => {
    try {
      const [picks, trending, artists, playlists] = await Promise.all([
        DiscoveryService.getQuickPicks(),
        DiscoveryService.getTrendingHits(),
        DiscoveryService.getTopArtists(),
        DiscoveryService.getFeaturedPlaylists(),
      ]);

      setQuickPicks(picks);
      setTrendingTracks(trending);
      setPopularArtists(artists);
      setFeaturedPlaylists(playlists);
    } catch (err) {
      console.warn('Failed to load home data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadHomeData();
  };

  // Convert trending tracks to MediaSection items
  const trendingItems: MediaSectionItem[] = trendingTracks.map((t, idx) => ({
    id: t.id,
    title: t.title,
    subtitle: t.artist,
    imageUrl: t.thumbnail,
    onPress: () => playTrack(t, trendingTracks, idx),
  }));

  // Convert artists to MediaSection items
  const artistItems: MediaSectionItem[] = popularArtists.map((a) => ({
    id: a.id || a.browseId,
    title: a.title || a.name,
    subtitle: 'Artist',
    imageUrl: a.thumbnail || a.thumbnails?.[0]?.url,
    isCircular: true,
    onPress: () => {
      const id = a.browseId || a.id;
      if (id) router.push(`/artist/${id}` as any);
    },
  }));

  // Convert playlists to MediaSection items
  const playlistItems: MediaSectionItem[] = featuredPlaylists.map((p) => ({
    id: p.id || p.playlistId || p.browseId,
    title: p.title,
    subtitle: p.author || p.subtitle || 'Playlist',
    imageUrl: p.thumbnail || p.thumbnails?.[0]?.url,
    onPress: () => {
      const id = p.playlistId || p.id || p.browseId?.replace(/^VL/, '');
      if (id) router.push(`/playlist/${id}` as any);
    },
  }));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Time Aware Greeting Header with Filter Pills */}
        <GreetingHeader
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
        />

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <>
            {/* Quick Picks 2x3 Grid */}
            <QuickPicksGrid tracks={quickPicks} />

            {/* Trending Today */}
            <MediaSection
              title="Trending Hits"
              subtitle="The most played songs right now"
              items={trendingItems}
            />

            {/* Popular Artists */}
            <MediaSection
              title="Popular Artists"
              items={artistItems}
              cardSize={130}
            />

            {/* Featured Playlists */}
            <MediaSection
              title="Featured Playlists"
              subtitle="Curated for you"
              items={playlistItems}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 60,
  },
  loadingContainer: {
    paddingVertical: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
