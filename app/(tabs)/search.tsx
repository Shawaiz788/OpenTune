import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Search, X, Music2 } from 'lucide-react-native';
import Colors from '../../src/constants/Colors';
import { TrackRow } from '../../src/components/common/TrackRow';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { GenreGrid } from '../../src/components/search/GenreGrid';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ytmusic } from '../../src/services/ytmusic';
import { YouTubeSearchService } from '../../src/services/youtube-search';
import { useDebounce } from '../../src/hooks/useDebounce';
import { useAudioPlayer } from '../../src/context/AudioPlayerContext';
import { Track, Artist, Album, Playlist } from '../../src/types/music';

type SearchFilter = 'all' | 'songs' | 'artists' | 'albums' | 'playlists';

export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { playTrack } = useAudioPlayer();

  const [query, setQuery] = useState((params.initialQuery as string) || '');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);

  // Search Results
  const [songs, setSongs] = useState<Track[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);

  const debouncedQuery = useDebounce(query, 350);

  // Fetch live suggestions
  useEffect(() => {
    async function fetchLiveSuggestions() {
      if (!query.trim() || query.length < 2) {
        setSuggestions([]);
        return;
      }
      try {
        const list = await ytmusic.getSearchSuggestions(query);
        if (list.length > 0) {
          setSuggestions(list.slice(0, 6));
        } else {
          const ytList = await YouTubeSearchService.getSuggestions(query);
          setSuggestions(ytList.slice(0, 6));
        }
      } catch {
        setSuggestions([]);
      }
    }
    fetchLiveSuggestions();
  }, [query]);

  // Perform Search
  const executeSearch = useCallback(async (searchQuery: string, searchFilter: SearchFilter) => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    setIsSearching(true);
    setSuggestions([]);

    try {
      if (searchFilter === 'all') {
        const [songsRes, artistsRes, albumsRes, playlistsRes] = await Promise.all([
          ytmusic.search(searchQuery, 'songs'),
          ytmusic.search(searchQuery, 'artists'),
          ytmusic.search(searchQuery, 'albums'),
          ytmusic.search(searchQuery, 'playlists'),
        ]);

        setSongs((songsRes.results || []).filter((r: any) => r.title && (r.id || r.videoId)) as Track[]);
        setArtists((artistsRes.results || []).filter((r: any) => r.name || r.title) as Artist[]);
        setAlbums((albumsRes.results || []).filter((r: any) => r.title) as Album[]);
        setPlaylists((playlistsRes.results || []).filter((r: any) => r.title) as Playlist[]);
      } else {
        const res = await ytmusic.search(searchQuery, searchFilter);
        const results = res.results || [];
        if (searchFilter === 'songs') setSongs(results as Track[]);
        else if (searchFilter === 'artists') setArtists(results as Artist[]);
        else if (searchFilter === 'albums') setAlbums(results as Album[]);
        else if (searchFilter === 'playlists') setPlaylists(results as Playlist[]);
      }
    } catch (err) {
      console.warn('Search failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debouncedQuery.trim()) {
      executeSearch(debouncedQuery, filter);
    } else {
      setIsSearching(false);
      setSongs([]);
      setArtists([]);
      setAlbums([]);
      setPlaylists([]);
    }
  }, [debouncedQuery, filter, executeSearch]);

  const handleClear = () => {
    setQuery('');
    setIsSearching(false);
    setSuggestions([]);
  };

  const handleSuggestionPress = (sug: string) => {
    setQuery(sug);
    executeSearch(sug, filter);
  };

  // Convert entity lists to MediaSectionItems
  const artistItems: MediaSectionItem[] = artists.map((a) => ({
    id: a.id || a.browseId || '',
    title: a.name || (a as any).title,
    subtitle: 'Artist',
    imageUrl: a.thumbnail,
    isCircular: true,
    onPress: () => {
      const id = a.browseId || a.id;
      if (id) router.push(`/artist/${id}` as any);
    },
  }));

  const albumItems: MediaSectionItem[] = albums.map((al) => ({
    id: al.id || al.browseId || '',
    title: al.title,
    subtitle: al.artist || al.year || 'Album',
    imageUrl: al.thumbnail,
    onPress: () => {
      const id = al.browseId || al.id;
      if (id) router.push(`/album/${id}` as any);
    },
  }));

  const playlistItems: MediaSectionItem[] = playlists.map((pl) => ({
    id: pl.id || pl.playlistId || '',
    title: pl.title,
    subtitle: pl.author || 'Playlist',
    imageUrl: pl.thumbnail,
    onPress: () => {
      const id = pl.playlistId || pl.id;
      if (id) router.push(`/playlist/${id}` as any);
    },
  }));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      {/* Header & Sticky Search Bar */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Search</Text>

        <View style={styles.searchBar}>
          <Search size={20} color={Colors.textSecondary} />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="What do you want to listen to?"
            placeholderTextColor={Colors.textSecondary}
            returnKeyType="search"
            onSubmitEditing={() => executeSearch(query, filter)}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
              <X size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Chips when searching */}
        {isSearching && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScrollView}
            contentContainerStyle={styles.filterPills}
          >
            {(['all', 'songs', 'artists', 'albums', 'playlists'] as SearchFilter[]).map((f) => (
              <TouchableOpacity
                key={f}
                style={[styles.pill, filter === f && styles.activePill]}
                onPress={() => setFilter(f)}
              >
                <Text
                  style={[
                    styles.pillText,
                    filter === f && styles.activePillText,
                  ]}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Suggestions Dropdown */}
      {suggestions.length > 0 && !isSearching && (
        <View style={styles.suggestionsContainer}>
          {suggestions.map((sug, idx) => (
            <TouchableOpacity
              key={`${sug}_${idx}`}
              style={styles.suggestionRow}
              onPress={() => handleSuggestionPress(sug)}
            >
              <Search size={16} color={Colors.textSubdued} />
              <Text style={styles.suggestionText}>{sug}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Body Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : isSearching ? (
        /* Results View */
        <ScrollView
          style={styles.resultsContainer}
          contentContainerStyle={styles.resultsContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Songs Section */}
          {songs.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Songs</Text>
              {songs.slice(0, 10).map((song, idx) => (
                <TrackRow
                  key={`${song.id}_${idx}`}
                  track={song}
                  index={idx}
                  playlistContext={songs}
                  onOptionsPress={setSelectedTrackForOptions}
                />
              ))}
            </View>
          )}

          {/* Artists Section */}
          {artistItems.length > 0 && (
            <MediaSection
              title="Artists"
              items={artistItems}
              cardSize={130}
            />
          )}

          {/* Albums Section */}
          {albumItems.length > 0 && (
            <MediaSection title="Albums" items={albumItems} />
          )}

          {/* Playlists Section */}
          {playlistItems.length > 0 && (
            <MediaSection title="Playlists" items={playlistItems} />
          )}

          {songs.length === 0 &&
            artists.length === 0 &&
            albums.length === 0 &&
            playlists.length === 0 && (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>No results found</Text>
                <Text style={styles.emptySubtitle}>
                  Please check your spelling or search for something else.
                </Text>
              </View>
            )}
        </ScrollView>
      ) : (
        /* Idle Browse All Genres Grid */
        <ScrollView
          style={styles.browseContainer}
          contentContainerStyle={{ paddingBottom: 130 }}
          showsVerticalScrollIndicator={false}
        >
          <GenreGrid
            onSelectGenre={(g) => {
              setQuery(g.query);
              executeSearch(g.query, 'all');
            }}
          />
        </ScrollView>
      )}

      {/* Track Options Sheet */}
      <TrackOptionsSheet
        track={selectedTrackForOptions}
        visible={!!selectedTrackForOptions}
        onClose={() => setSelectedTrackForOptions(null)}
      />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
  },
  input: {
    flex: 1,
    marginLeft: 8,
    color: '#000000',
    fontSize: 15,
    fontWeight: '600',
  },
  clearBtn: {
    padding: 4,
  },
  filterScrollView: {
    marginTop: 12,
  },
  filterPills: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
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
  suggestionsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.background,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  suggestionText: {
    color: Colors.text,
    fontSize: 15,
    marginLeft: 14,
    fontWeight: '500',
  },
  resultsContainer: {
    flex: 1,
  },
  resultsContent: {
    paddingBottom: 130,
  },
  browseContainer: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    paddingHorizontal: 32,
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
  },
});
