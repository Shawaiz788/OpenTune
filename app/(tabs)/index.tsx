import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react-native';
import { usePreferences } from '../../src/context/PreferencesContext';
import { GreetingHeader, HomeFilter } from '../../src/components/home/GreetingHeader';
import { QuickPicksGrid } from '../../src/components/home/QuickPicksGrid';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { DiscoveryService } from '../../src/services/discovery';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { useLibrary } from '../../src/context/LibraryContext';

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = usePreferences();
  const { playTrack } = useAudioPlayer();
  const { recentlyPlayed } = useLibrary();

  const [activeFilter, setActiveFilter] = useState<HomeFilter>('all');

  const {
    data: homeData,
    isLoading: loading,
    isRefetching: refreshing,
    refetch,
  } = useQuery({
    queryKey: ['homeData'],
    queryFn: async () => {
      const [picks, trending, artists, playlists] = await Promise.all([
        DiscoveryService.getQuickPicks(),
        DiscoveryService.getTrendingHits(),
        DiscoveryService.getTopArtists(),
        DiscoveryService.getFeaturedPlaylists(),
      ]);
      return { picks, trending, artists, playlists };
    },
  });

  const quickPicks = homeData?.picks || [];
  const trendingTracks = homeData?.trending || [];
  const popularArtists = homeData?.artists || [];
  const featuredPlaylists = homeData?.playlists || [];

  const isAllEmpty =
    !loading &&
    quickPicks.length === 0 &&
    trendingTracks.length === 0 &&
    popularArtists.length === 0 &&
    featuredPlaylists.length === 0;

  const recentItems: MediaSectionItem[] = recentlyPlayed.slice(0, 12).map((t, idx) => ({
    id: t.id,
    title: t.title,
    subtitle: t.artist,
    imageUrl: t.highResThumbnail || t.thumbnail,
    onPress: () => playTrack(t, recentlyPlayed, idx),
  }));

  const trendingItems: MediaSectionItem[] = trendingTracks.map((t, idx) => ({
    id: t.id,
    title: t.title,
    subtitle: t.artist,
    imageUrl: t.highResThumbnail || t.thumbnail,
    onPress: () => playTrack(t, trendingTracks, idx),
  }));

  const artistItems: MediaSectionItem[] = popularArtists.map((a) => ({
    id: a.id || a.browseId,
    title: a.title || a.name,
    subtitle: 'Artist',
    imageUrl: a.highResThumbnail || a.thumbnail || a.thumbnails?.[0]?.url,
    isCircular: true,
    onPress: () => {
      const id = a.browseId || a.id;
      if (id) router.push(`/artist/${id}` as any);
    },
  }));

  const playlistItems: MediaSectionItem[] = featuredPlaylists.map((p) => ({
    id: p.id || p.playlistId || (p as any).browseId,
    title: p.title,
    subtitle: p.author || (p as any).subtitle || 'Playlist',
    imageUrl: (p as any).highResThumbnail || p.thumbnail || (p as any).thumbnails?.[0]?.url,
    onPress: () => {
      const id = p.playlistId || p.id || (p as any).browseId?.replace(/^VL/, '');
      if (id) router.push(`/playlist/${id}` as any);
    },
  }));

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refetch}
            tintColor={theme.accent}
          />
        }
      >
        <GreetingHeader
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          onOpenSettings={() => router.push('/settings' as any)}
          onOpenHistory={() => router.push('/(tabs)/library' as any)}
        />

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : isAllEmpty ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              Couldn&apos;t reach music catalog
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              Check your connection and pull down or tap below to retry.
            </Text>
            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: theme.accent }]}
              onPress={() => refetch()}
            >
              <RefreshCw size={15} color={theme.onAccent} />
              <Text style={[styles.retryBtnText, { color: theme.onAccent }]}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {(activeFilter === 'all' || activeFilter === 'trending') && (
              <QuickPicksGrid tracks={quickPicks} />
            )}

            {activeFilter === 'all' && recentItems.length > 0 && (
              <MediaSection
                title="Play again"
                items={recentItems}
                cardSize={132}
              />
            )}

            {(activeFilter === 'all' || activeFilter === 'trending') && (
              <MediaSection
                title="Trending now"
                subtitle="Charts"
                items={trendingItems}
                cardSize={152}
              />
            )}

            {(activeFilter === 'all' || activeFilter === 'artists') && (
              <MediaSection
                title="Popular artists"
                items={artistItems}
                cardSize={126}
              />
            )}

            {(activeFilter === 'all' || activeFilter === 'playlists') && (
              <MediaSection
                title="Featured playlists"
                subtitle="Curated"
                items={playlistItems}
                cardSize={152}
              />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 165,
  },
  loadingContainer: {
    paddingVertical: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginHorizontal: 20,
    marginTop: 40,
    padding: 28,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
