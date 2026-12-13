import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Heart,
  ListPlus,
  Radio,
  User,
  Disc3,
  X,
  Plus,
  ArrowDownToLine,
  Trash2,
} from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { Track } from '../../types/music';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useDownload } from '../../context/DownloadContext';
import { usePreferences } from '../../context/PreferencesContext';
import { GlassSurface } from './GlassSurface';

interface TrackOptionsSheetProps {
  track: Track | null;
  visible: boolean;
  onClose: () => void;
  playlistId?: string;
  onRemoveFromPlaylist?: () => void;
}

export const TrackOptionsSheet: React.FC<TrackOptionsSheetProps> = ({
  track,
  visible,
  onClose,
  playlistId,
  onRemoveFromPlaylist,
}) => {
  const router = useRouter();
  const { addToQueue, playTrack } = useAudioPlayer();
  const {
    isLiked,
    toggleLike,
    customPlaylists,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    createPlaylist,
  } = useLibrary();
  const {
    isDownloaded,
    isDownloading,
    downloadTrack,
    removeDownload,
    getDownloadProgress,
  } = useDownload();

  const { theme } = usePreferences();
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);

  if (!track) return null;

  const liked = isLiked(track.id || track.videoId || '');
  const downloaded = isDownloaded(track.id || track.videoId || '');
  const downloading = isDownloading(track.id || track.videoId || '');
  const downloadProgress = Math.round(
    getDownloadProgress(track.id || track.videoId || '') * 100
  );

  const handleClose = () => {
    setShowPlaylistPicker(false);
    onClose();
  };

  const handleGoToArtist = () => {
    handleClose();
    if (track.artistId) {
      router.push(`/artist/${track.artistId}` as any);
    } else {
      router.push({
        pathname: '/(tabs)/search',
        params: { initialQuery: track.artist },
      } as any);
    }
  };

  const handleGoToAlbum = () => {
    handleClose();
    if (track.albumId) {
      router.push(`/album/${track.albumId}` as any);
    }
  };

  const handleStartRadio = () => {
    handleClose();
    playTrack(track);
  };

  const handleAddToQueue = () => {
    addToQueue(track);
    handleClose();
  };

  const handleAddToPlaylist = async (targetPlaylistId: string) => {
    await addTrackToPlaylist(targetPlaylistId, track);
    handleClose();
  };

  const handleRemoveFromThisPlaylist = async () => {
    if (playlistId) {
      await removeTrackFromPlaylist(playlistId, track.id || track.videoId || '');
      onRemoveFromPlaylist?.();
      handleClose();
    }
  };

  const handleToggleDownload = async () => {
    if (downloaded) {
      await removeDownload(track.id || track.videoId || '');
    } else {
      await downloadTrack(track);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          onPress={handleClose}
          activeOpacity={1}
        />

        <GlassSurface style={styles.sheetContainer} borderRadius={28} intensity={55} strong>
          <View style={styles.handleBar} />

          <View style={styles.header}>
            {track.thumbnail && (
              <Image
                source={{ uri: track.thumbnail }}
                style={styles.headerImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            )}
            <View style={styles.headerInfo}>
              <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={[styles.headerArtist, { color: theme.textSecondary }]} numberOfLines={1}>
                {track.artist}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              style={[styles.closeBtn, { backgroundColor: theme.cardSurface }]}
            >
              <X size={19} color={theme.text} />
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.divider }]} />

          {showPlaylistPicker ? (
            <ScrollView style={styles.playlistPickerContainer}>
              <Text style={styles.sectionTitle}>ADD TO PLAYLIST</Text>

              {customPlaylists.map((pl, idx) => (
                <TouchableOpacity
                  key={`${pl.id}_${idx}`}
                  style={styles.optionRow}
                  onPress={() => handleAddToPlaylist(pl.id)}
                >
                  <ListPlus size={20} color={Colors.text} />
                  <Text style={styles.optionText}>{pl.title}</Text>
                  <Text style={styles.trackCountText}>{pl.trackCount || 0}</Text>
                </TouchableOpacity>
              ))}

              {customPlaylists.length === 0 && (
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={async () => {
                    const pl = await createPlaylist('My Playlist #1');
                    await handleAddToPlaylist(pl.id);
                  }}
                >
                  <Plus size={20} color={Colors.primaryLight} />
                  <Text style={[styles.optionText, { color: Colors.primaryLight }]}>
                    Create New Playlist
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          ) : (
            <ScrollView style={styles.optionsList}>
              {playlistId && (
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={handleRemoveFromThisPlaylist}
                >
                  <Trash2 size={20} color={Colors.error} />
                  <Text style={[styles.optionText, { color: Colors.error }]}>
                    Remove from this playlist
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => toggleLike(track)}
              >
                <Heart
                  size={20}
                  color={liked ? Colors.heart : Colors.text}
                  fill={liked ? Colors.heart : 'transparent'}
                />
                <Text style={styles.optionText}>
                  {liked ? 'Remove from Liked Songs' : 'Like Song'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={handleToggleDownload}
                disabled={downloading}
              >
                {downloaded ? (
                  <>
                    <Trash2 size={20} color={Colors.error} />
                    <Text style={[styles.optionText, { color: Colors.error }]}>
                      Remove Offline Download
                    </Text>
                  </>
                ) : (
                  <>
                    <ArrowDownToLine
                      size={20}
                      color={downloading ? Colors.primaryLight : Colors.text}
                    />
                    <Text
                      style={[
                        styles.optionText,
                        downloading && { color: Colors.primaryLight },
                      ]}
                    >
                      {downloading
                        ? `Downloading... ${downloadProgress}%`
                        : 'Download for Offline'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => setShowPlaylistPicker(true)}
              >
                <ListPlus size={20} color={Colors.text} />
                <Text style={styles.optionText}>Add to Playlist</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.optionRow} onPress={handleAddToQueue}>
                <Plus size={20} color={Colors.text} />
                <Text style={styles.optionText}>Add to Up Next</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.optionRow} onPress={handleStartRadio}>
                <Radio size={20} color={Colors.text} />
                <Text style={styles.optionText}>Start Song Radio</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.optionRow} onPress={handleGoToArtist}>
                <User size={20} color={Colors.text} />
                <Text style={styles.optionText}>View Artist</Text>
              </TouchableOpacity>

              {track.albumId && (
                <TouchableOpacity style={styles.optionRow} onPress={handleGoToAlbum}>
                  <Disc3 size={20} color={Colors.text} />
                  <Text style={styles.optionText}>View Album</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          )}
        </GlassSurface>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheetContainer: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingBottom: 34,
    maxHeight: '80%',
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerImage: {
    width: 52,
    height: 52,
    borderRadius: 12,
    marginRight: 14,
    backgroundColor: Colors.cardHover,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: Colors.text,
    marginBottom: 3,
  },
  headerArtist: {
    fontSize: 13.5,
    color: Colors.textSecondary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.glassSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glassBorder,
  },
  optionsList: {
    paddingTop: 6,
  },
  playlistPickerContainer: {
    paddingTop: 6,
    maxHeight: 320,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.textSubdued,
    letterSpacing: 1.3,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 22,
    gap: 16,
  },
  optionText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  trackCountText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
});
