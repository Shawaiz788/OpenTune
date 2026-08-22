import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Heart, MoreVertical, Music2, ArrowDownToLine, Check } from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { Track } from '../../types/music';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useDownload } from '../../context/DownloadContext';

interface TrackRowProps {
  track: Track;
  index?: number;
  playlistContext?: Track[];
  showIndex?: boolean;
  onOptionsPress?: (track: Track) => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  playlistContext,
  showIndex = false,
  onOptionsPress,
}) => {
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudioPlayer();
  const { isLiked, toggleLike } = useLibrary();
  const { isDownloaded, isDownloading } = useDownload();

  const isCurrent = currentTrack?.id === track.id || (track.videoId && currentTrack?.videoId === track.videoId);
  const liked = isLiked(track.id || track.videoId || '');
  const downloaded = isDownloaded(track.id || track.videoId || '');
  const downloading = isDownloading(track.id || track.videoId || '');

  const handlePress = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playTrack(track, playlistContext, index);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.container, isCurrent && styles.activeContainer]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      {showIndex && index !== undefined && (
        <Text style={[styles.indexText, isCurrent && styles.activeText]}>
          {index + 1}
        </Text>
      )}

      {track.thumbnail ? (
        <Image source={{ uri: track.thumbnail }} style={styles.thumbnail} />
      ) : (
        <View style={[styles.thumbnail, styles.placeholderThumbnail]}>
          <Music2 size={18} color={Colors.textSecondary} />
        </View>
      )}

      <View style={styles.infoContainer}>
        <Text
          style={[styles.title, isCurrent && styles.activeText]}
          numberOfLines={1}
        >
          {track.title}
        </Text>
        <View style={styles.artistRow}>
          {downloaded && (
            <View style={styles.downloadIconBadge}>
              <ArrowDownToLine size={11} color="#000000" />
            </View>
          )}
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist || 'Unknown Artist'}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.actionButton}
        onPress={() => toggleLike(track)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Heart
          size={18}
          color={liked ? Colors.heart : Colors.textSubdued}
          fill={liked ? Colors.heart : 'transparent'}
        />
      </TouchableOpacity>

      {onOptionsPress && (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onOptionsPress(track)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <MoreVertical size={18} color={Colors.textSecondary} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  activeContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  indexText: {
    color: Colors.textSecondary,
    fontSize: 14,
    width: 24,
    fontWeight: '500',
    textAlign: 'center',
    marginRight: 8,
  },
  thumbnail: {
    width: 48,
    height: 48,
    borderRadius: 4,
    backgroundColor: Colors.cardHover,
  },
  placeholderThumbnail: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContainer: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  title: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 3,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  downloadIconBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  artist: {
    color: Colors.textSecondary,
    fontSize: 13,
    flex: 1,
  },
  activeText: {
    color: Colors.primary,
  },
  actionButton: {
    padding: 6,
    marginLeft: 4,
  },
});
