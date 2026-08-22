import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
} from 'react-native';
import { Play, Pause, Music2 } from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { Track } from '../../types/music';
import { useAudioPlayer } from '../../context/AudioPlayerContext';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 40) / 2;

interface QuickPicksGridProps {
  tracks: Track[];
}

export const QuickPicksGrid: React.FC<QuickPicksGridProps> = ({ tracks }) => {
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudioPlayer();

  if (!tracks || tracks.length === 0) return null;

  const displayTracks = tracks.slice(0, 6);

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {displayTracks.map((track, idx) => {
          const isCurrent = currentTrack?.id === track.id || (track.videoId && currentTrack?.videoId === track.videoId);

          const handlePress = () => {
            if (isCurrent) {
              togglePlayPause();
            } else {
              playTrack(track, displayTracks, idx);
            }
          };

          return (
            <TouchableOpacity
              key={`${track.id}_${idx}`}
              style={[styles.card, isCurrent && styles.activeCard]}
              onPress={handlePress}
              activeOpacity={0.7}
            >
              {track.thumbnail ? (
                <Image
                  source={{ uri: track.thumbnail }}
                  style={styles.thumbnail}
                />
              ) : (
                <View style={[styles.thumbnail, styles.placeholder]}>
                  <Music2 size={16} color={Colors.textSecondary} />
                </View>
              )}

              <Text style={styles.title} numberOfLines={2}>
                {track.title}
              </Text>

              {isCurrent && (
                <View style={styles.playBadge}>
                  {isPlaying ? (
                    <Pause size={12} color="#000000" fill="#000000" />
                  ) : (
                    <Play size={12} color="#000000" fill="#000000" />
                  )}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  card: {
    width: CARD_WIDTH,
    height: 54,
    backgroundColor: Colors.backgroundElevated,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  activeCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  thumbnail: {
    width: 54,
    height: 54,
    backgroundColor: Colors.cardHover,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 8,
    lineHeight: 16,
  },
  playBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
});
