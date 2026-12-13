import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Search, X, Download } from 'lucide-react-native';
import { usePreferences } from '../../src/context/PreferencesContext';
import { TrackRow } from '../../src/components/common/TrackRow';
import { MediaSection, MediaSectionItem } from '../../src/components/home/MediaSection';
import { GenreGrid } from '../../src/components/search/GenreGrid';
import { TrackOptionsSheet } from '../../src/components/common/TrackOptionsSheet';
import { ImportPlaylistModal } from '../../src/components/library/ImportPlaylistModal';
import { parseMusicUrl } from '../../src/services/playlist-import';
import { ytmusic } from '../../src/services/ytmusic';
import { YouTubeSearchService } from '../../src/services/youtube-search';
import { useDebounce } from '../../src/hooks/useDebounce';
import { Track, Artist, Album, Playlist } from '../../src/types/music';

type SearchFilter = 'all' | 'songs' | 'artists' | 'albums' | 'playlists';

export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { theme } = usePreferences();

  const [query, setQuery] = useState((params.initialQuery as string) || '');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedTrackForOptions, setSelectedTrackForOptions] = useState<Track | null>(null);
  const [importModalUrl, setImportModalUrl] = useState<string | null>(null);
  const detectedLink = parseMusicUrl(query);

  const [songs, setSongs] = useState<Track[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);

  const debouncedQuery = useDebounce(query, 320);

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
        } else if (Platform.OS !== 'web') {
          const ytList = await YouTubeSearchService.getSuggestions(query);
          setSuggestions(ytList.slice(0, 6));
        }
      } catch {
        setSuggestions([]);
      }
    }
    fetchLiveSuggestions();
  }, [query]);

  const executeSearch = useCallback(async (searchQuery: string, searchFilter: SearchFilter) => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    setIsSearching(true);
    setSuggestions([]);

    try {
      if (searchFilter === 'all') {
        const [songsRes, artistsRes, albumsRes, playlistsRes] = await Promise.all([
          ytmusic.search(searchQuery, 'songs').catch(() => ({ results: [] })),
          ytmusic.search(searchQuery, 'artists').catch(() => ({ results: [] })),
          ytmusic.search(searchQuery, 'albums').catch(() => ({ results: [] })),
          ytmusic.search(searchQuery, 'playlists').catch(() => ({ results: [] })),
        ]);

        setSongs(
          (songsRes.results || []).filter((r: any) => r.title && (r.id || r.videoId)) as Track[]
        );
        setArtists(
          (artistsRes.results || []).filter((r: any) => r.name || r.title) as Artist[]
        );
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
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={[styles.eyebrow, { color: theme.textSubdued }]}>CATALOG</Text>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Search</Text>

          <View
            style={[
              styles.searchBar,
              { backgroundColor: theme.cardSurface, borderColor: theme.border },
            ]}
          >
            <Search size={18} color={theme.textSecondary} />
            <TextInput
              style={[styles.input, { color: theme.text }]}
              value={query}
              onChangeText={setQuery}
              placeholder="Songs, artists, albums, or moods..."
              placeholderTextColor={theme.textSubdued}
              returnKeyType="search"
              onSubmitEditing={() => executeSearch(query, filter)}
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={handleClear}
                style={[styles.clearBtn, { backgroundColor: theme.chipBg }]}
              >
                <X size={14} color={theme.text} />
              </TouchableOpacity>
            )}
          </View>

          {detectedLink && (
            <TouchableOpacity
              style={[
                styles.linkDetectCard,
                {
                  backgroundColor: theme.accentSoft,
                  borderColor: theme.accentBorder,
                  borderRadius: theme.tileRadius,
                },
              ]}
              onPress={() => setImportModalUrl(query.trim())}
              activeOpacity={0.8}
            >
              <Download size={18} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.linkDetectTitle, { color: theme.text }]}>
                  {detectedLink.platform === 'spotify' ? 'Spotify' : 'YouTube'}{' '}
                  {detectedLink.kind} link detected
                </Text>
                <Text style={[styles.linkDetectSub, { color: theme.textSecondary }]}>
                  Tap to import directly into your OpenTune library
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {isSearching && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScrollView}
              contentContainerStyle={styles.filterPills}
            >
              {(['all', 'songs', 'artists', 'albums', 'playlists'] as SearchFilter[]).map((f) => {
                const active = filter === f;
                return (
                  <TouchableOpacity
                    key={f}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.chipActiveBg : theme.chipBg,
                        borderColor: active ? theme.chipActiveBg : theme.border,
                      },
                    ]}
                    onPress={() => setFilter(f)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.chipActiveText : theme.textSecondary },
                        active && { fontWeight: '700' },
                      ]}
                    >
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {suggestions.length > 0 && !isSearching && (
          <View style={styles.suggestionsContainer}>
            {suggestions.map((sug, idx) => (
              <TouchableOpacity
                key={`${sug}_${idx}`}
                style={[styles.suggestionRow, { borderBottomColor: theme.divider }]}
                onPress={() => handleSuggestionPress(sug)}
              >
                <Search size={15} color={theme.textSubdued} />
                <Text style={[styles.suggestionText, { color: theme.text }]}>{sug}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : isSearching ? (
          <ScrollView
            style={styles.resultsContainer}
            contentContainerStyle={styles.resultsContent}
            showsVerticalScrollIndicator={false}
          >
            {songs.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.textSubdued }]}>SONGS</Text>
                {songs.slice(0, 12).map((song, idx) => (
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

            {artistItems.length > 0 && (
              <MediaSection title="Artists" items={artistItems} cardSize={126} />
            )}

            {albumItems.length > 0 && (
              <MediaSection title="Albums" items={albumItems} />
            )}

            {playlistItems.length > 0 && (
              <MediaSection title="Playlists" items={playlistItems} />
            )}

            {songs.length === 0 &&
              artists.length === 0 &&
              albums.length === 0 &&
              playlists.length === 0 && (
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    No results found
                  </Text>
                  <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                    Try another spelling or search by artist name.
                  </Text>
                </View>
              )}
          </ScrollView>
        ) : (
          <ScrollView
            style={styles.browseContainer}
            contentContainerStyle={{ paddingBottom: 170 }}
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

        <TrackOptionsSheet
          track={selectedTrackForOptions}
          visible={!!selectedTrackForOptions}
          onClose={() => setSelectedTrackForOptions(null)}
        />

        <ImportPlaylistModal
          visible={!!importModalUrl}
          initialUrl={importModalUrl || ''}
          onClose={() => setImportModalUrl(null)}
          onImported={(id) => {
            setImportModalUrl(null);
            setQuery('');
            router.push(`/playlist/${id}` as any);
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1.1,
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 46,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    fontWeight: '500',
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkDetectCard: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linkDetectTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  linkDetectSub: {
    fontSize: 12,
    marginTop: 1,
  },
  filterScrollView: {
    marginTop: 12,
  },
  filterPills: {
    flexDirection: 'row',
    paddingBottom: 4,
    gap: 8,
  },
  pill: {
    height: 33,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '500',
  },
  suggestionsContainer: {
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  suggestionText: {
    fontSize: 15,
    marginLeft: 14,
    fontWeight: '500',
  },
  resultsContainer: {
    flex: 1,
  },
  resultsContent: {
    paddingBottom: 170,
  },
  browseContainer: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    paddingHorizontal: 22,
    marginBottom: 10,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    paddingVertical: 64,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
