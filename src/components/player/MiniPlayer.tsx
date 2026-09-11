import { useRouter } from 'expo-router';
import { Heart, Music2, Pause, Play, SkipForward, X } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Colors from '../../constants/Colors';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';

export const MiniPlayer: React.FC = () => {
  const router = useRouter();
  const { currentTrack, isPlaying, isBuffering, positionMillis, durationMillis, togglePlayPause, playNext, stopTrack } =
    useAudioPlayer();
  const { isLiked, toggleLike } = useLibrary();

  if (!currentTrack) return null;

  const liked = isLiked(currentTrack.id || currentTrack.videoId || '');
  const progressRatio = durationMillis > 0 ? Math.min(positionMillis / durationMillis, 1) : 0;

  const handleOpenFullPlayer = () => {
    router.push('/modal/player' as any);
  };

  return (
    <View style={styles.outerContainer}>
      <View style={styles.innerCard}>
        {/* Clickable Track Info (opens full player modal) */}
        <TouchableOpacity
          style={styles.trackInfoContainer}
          onPress={handleOpenFullPlayer}
          activeOpacity={0.7}
        >
          {/* Album Artwork */}
          {currentTrack.thumbnail ? (
            <Image
              source={{ uri: currentTrack.thumbnail }}
              style={styles.artwork}
            />
          ) : (
            <View style={[styles.artwork, styles.placeholderArtwork]}>
              <Music2 size={16} color={Colors.textSecondary} />
            </View>
          )}

          {/* Track Title & Artist */}
          <View style={styles.trackInfo}>
            <Text style={styles.title} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {currentTrack.artist || 'Unknown Artist'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Heart / Like Button */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => toggleLike(currentTrack)}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
        >
          <Heart
            size={20}
            color={liked ? Colors.heart : Colors.textSecondary}
            fill={liked ? Colors.heart : 'transparent'}
          />
        </TouchableOpacity>

        {/* Play/Pause Button */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={togglePlayPause}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
        >
          {isBuffering ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : isPlaying ? (
            <Pause size={22} color={Colors.text} fill={Colors.text} />
          ) : (
            <Play
              size={22}
              color={Colors.text}
              fill={Colors.text}
              style={{ marginLeft: 2 }}
            />
          )}
        </TouchableOpacity>

        {/* Next Track Button */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={playNext}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
        >
          <SkipForward size={20} color={Colors.text} />
        </TouchableOpacity>

        {/* Close / Stop Button */}
        <TouchableOpacity
          style={styles.closeButton}
          onPress={stopTrack}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
        >
          <X size={16} color={Colors.textSecondary} />
        </TouchableOpacity>

        {/* Bottom Progress Line */}
        <View style={styles.progressBarBackground}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${progressRatio * 100}%` },
            ]}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    paddingHorizontal: 8,
    paddingBottom: 4,
    backgroundColor: 'transparent',
  },
  innerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundElevated,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    overflow: 'hidden',
    position: 'relative',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
  },
  trackInfoContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  artwork: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: Colors.cardHover,
  },
  placeholderArtwork: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackInfo: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
  },
  title: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  artist: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  iconButton: {
    padding: 6,
    marginLeft: 4,
  },
  closeButton: {
    padding: 6,
    marginLeft: 2,
    opacity: 0.7,
  },
  progressBarBackground: {
    position: 'absolute',
    bottom: 0,
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 1,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 1,
  },
});
