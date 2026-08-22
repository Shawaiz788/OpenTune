import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Heart,
  ListPlus,
  Radio,
  User,
  Disc3,
  X,
  Plus,
  Check,
  ArrowDownToLine,
  Trash2,
} from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { Track } from '../../types/music';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useDownload } from '../../context/DownloadContext';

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
  const { isLiked, toggleLike, customPlaylists, addTrackToPlaylist, removeTrackFromPlaylist, createPlaylist } = useLibrary();
  const { isDownloaded, isDownloading, downloadTrack, removeDownload, getDownloadProgress } = useDownload();

  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);

  if (!track) return null;

  const liked = isLiked(track.id || track.videoId || '');
  const downloaded = isDownloaded(track.id || track.videoId || '');
  const downloading = isDownloading(track.id || track.videoId || '');
  const downloadProgress = Math.round(getDownloadProgress(track.id || track.videoId || '') * 100);

  const handleGoToArtist = () => {
    onClose();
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
    onClose();
    if (track.albumId) {
      router.push(`/album/${track.albumId}` as any);
    }
  };

  const handleStartRadio = () => {
    onClose();
    playTrack(track);
  };

  const handleAddToQueue = () => {
    addToQueue(track);
    onClose();
  };

  const handleAddToPlaylist = async (targetPlaylistId: string) => {
    await addTrackToPlaylist(targetPlaylistId, track);
    setShowPlaylistPicker(false);
    onClose();
  };

  const handleRemoveFromThisPlaylist = async () => {
    if (playlistId) {
      await removeTrackFromPlaylist(playlistId, track.id || track.videoId || '');
      onRemoveFromPlaylist?.();
      onClose();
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
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          onPress={() => {
            setShowPlaylistPicker(false);
            onClose();
          }}
          activeOpacity={1}
        />

        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            {track.thumbnail && (
              <Image source={{ uri: track.thumbnail }} style={styles.headerImage} />
            )}
            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={styles.headerArtist} numberOfLines={1}>
                {track.artist}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setShowPlaylistPicker(false);
                onClose();
              }}
              style={styles.closeBtn}
            >
              <X size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {showPlaylistPicker ? (
            /* Playlist Picker View */
            <ScrollView style={styles.playlistPickerContainer}>
              <Text style={styles.sectionTitle}>Add to playlist</Text>

              {customPlaylists.map((pl, idx) => (
                <TouchableOpacity
                  key={`${pl.id}_${idx}`}
                  style={styles.optionRow}
                  onPress={() => handleAddToPlaylist(pl.id)}
                >
                  <ListPlus size={20} color={Colors.text} />
                  <Text style={styles.optionText}>{pl.title}</Text>
                  <Text style={styles.trackCountText}>({pl.trackCount || 0})</Text>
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
                  <Plus size={20} color={Colors.primary} />
                  <Text style={[styles.optionText, { color: Colors.primary }]}>
                    Create New Playlist
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          ) : (
            /* Main Actions List */
            <ScrollView style={styles.optionsList}>
              {/* Option to Remove from Current Playlist if open inside a custom playlist */}
              {playlistId && (
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={handleRemoveFromThisPlaylist}
                >
                  <Trash2 size={22} color={Colors.error} />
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
                  size={22}
                  color={liked ? Colors.heart : Colors.text}
                  fill={liked ? Colors.heart : 'transparent'}
                />
                <Text style={styles.optionText}>
                  {liked ? 'Remove from Liked Songs' : 'Like'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={handleToggleDownload}
                disabled={downloading}
              >
                {downloaded ? (
                  <>
                    <Trash2 size={22} color={Colors.error} />
                    <Text style={[styles.optionText, { color: Colors.error }]}>
                      Remove from Downloads
                    </Text>
                  </>
                ) : (
                  <>
                    <ArrowDownToLine size={22} color={downloading ? Colors.primary : Colors.text} />
                    <Text style={[styles.optionText, downloading && { color: Colors.primary }]}>
                      {downloading ? `Downloading... ${downloadProgress}%` : 'Download Song'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={() => setShowPlaylistPicker(true)}
              >
                <ListPlus size={22} color={Colors.text} />
                <Text style={styles.optionText}>Add to playlist</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={handleAddToQueue}
              >
                <Plus size={22} color={Colors.text} />
                <Text style={styles.optionText}>Add to queue</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={handleStartRadio}
              >
                <Radio size={22} color={Colors.text} />
                <Text style={styles.optionText}>Go to song radio</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionRow}
                onPress={handleGoToArtist}
              >
                <User size={22} color={Colors.text} />
                <Text style={styles.optionText}>View artist</Text>
              </TouchableOpacity>

              {track.albumId && (
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={handleGoToAlbum}
                >
                  <Disc3 size={22} color={Colors.text} />
                  <Text style={styles.optionText}>View album</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingBottom: 36,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerImage: {
    width: 50,
    height: 50,
    borderRadius: 8,
    marginRight: 14,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  headerArtist: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  closeBtn: {
    padding: 8,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  optionsList: {
    paddingTop: 8,
  },
  playlistPickerContainer: {
    paddingTop: 8,
    maxHeight: 320,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 16,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.text,
    flex: 1,
  },
  trackCountText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
});
