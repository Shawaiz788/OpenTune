import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Heart, MoreHorizontal, Music2, ArrowDownToLine, Volume2 } from 'lucide-react-native';
import { Track } from '../../types/music';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { useLibrary } from '../../context/LibraryContext';
import { useDownload } from '../../context/DownloadContext';
import { usePreferences } from '../../context/PreferencesContext';
import { ScalePressable } from './ScalePressable';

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
  const { isDownloaded } = useDownload();
  const { theme, prefs } = usePreferences();

  const isCurrent =
    currentTrack?.id === track.id ||
    (Boolean(track.videoId) && currentTrack?.videoId === track.videoId);
  const liked = isLiked(track.id || track.videoId || '');
  const downloaded = isDownloaded(track.id || track.videoId || '');

  const thumbSize = prefs.compactMode ? 42 : 48;
  const thumbRadius = prefs.cardCornerStyle === 'sharp' ? 6 : 10;

  const handlePress = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playTrack(track, playlistContext, index);
    }
  };

  return (
    <ScalePressable
      style={[
        styles.container,
        { paddingVertical: prefs.compactMode ? 6 : 9 },
        isCurrent && {
          backgroundColor: theme.accentSoft,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.accentBorder,
        },
      ]}
      onPress={handlePress}
      scaleTo={0.985}
    >
      {showIndex && index !== undefined && (
        <View style={styles.indexSlot}>
          {isCurrent && isPlaying ? (
            <Volume2 size={15} color={theme.accent} />
          ) : (
            <Text
              style={[
                styles.indexText,
                { color: isCurrent ? theme.accent : theme.textSubdued },
              ]}
            >
              {index + 1}
            </Text>
          )}
        </View>
      )}

      <View
        style={[
          styles.thumbWrap,
          {
            borderRadius: thumbRadius,
            borderColor: isCurrent ? theme.accent : theme.border,
          },
        ]}
      >
        {track.thumbnail ? (
          <Image
            source={{ uri: track.thumbnail }}
            style={{
              width: thumbSize,
              height: thumbSize,
              backgroundColor: theme.surfaceRaised,
            }}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
          />
        ) : (
          <View
            style={[
              styles.placeholderThumbnail,
              {
                width: thumbSize,
                height: thumbSize,
                backgroundColor: theme.surfaceRaised,
              },
            ]}
          >
            <Music2 size={17} color={theme.textSubdued} />
          </View>
        )}
      </View>

      <View style={styles.infoContainer}>
        <Text
          style={[
            styles.title,
            { color: isCurrent ? theme.accent : theme.text, fontSize: 15 * theme.fontScale },
          ]}
          numberOfLines={1}
        >
          {track.title}
        </Text>
        <View style={styles.artistRow}>
          {downloaded && (
            <View style={[styles.downloadIconBadge, { backgroundColor: theme.accent }]}>
              <ArrowDownToLine size={9} color={theme.onAccent} strokeWidth={2.8} />
            </View>
          )}
          <Text
            style={[styles.artist, { color: theme.textSecondary, fontSize: 12.5 * theme.fontScale }]}
            numberOfLines={1}
          >
            {track.artist || 'Unknown Artist'}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.actionButton}
        onPress={() => toggleLike(track)}
        hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      >
        <Heart
          size={18}
          color={liked ? theme.heart : theme.textSubdued}
          fill={liked ? theme.heart : 'transparent'}
        />
      </TouchableOpacity>

      {onOptionsPress && (
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onOptionsPress(track)}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
        >
          <MoreHorizontal size={18} color={theme.textSecondary} />
        </TouchableOpacity>
      )}
    </ScalePressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginHorizontal: 8,
    borderRadius: 14,
  },
  indexSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  indexText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  thumbWrap: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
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
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.15,
    marginBottom: 2,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  downloadIconBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  artist: {
    fontSize: 12.5,
    fontWeight: '400',
    flex: 1,
  },
  actionButton: {
    padding: 7,
    marginLeft: 2,
  },
});
