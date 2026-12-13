import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Play, Pause, Music2 } from 'lucide-react-native';
import { Track } from '../../types/music';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { usePreferences } from '../../context/PreferencesContext';
import { ScalePressable } from '../common/ScalePressable';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 50) / 2;

interface QuickPicksGridProps {
  tracks: Track[];
}

export const QuickPicksGrid: React.FC<QuickPicksGridProps> = ({ tracks }) => {
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudioPlayer();
  const { theme, prefs } = usePreferences();

  if (!tracks || tracks.length === 0) return null;

  const displayTracks = tracks.slice(0, 6);
  const cardHeight = prefs.compactMode ? 52 : 58;

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {displayTracks.map((track, idx) => {
          const isCurrent =
            currentTrack?.id === track.id ||
            (Boolean(track.videoId) && currentTrack?.videoId === track.videoId);

          const handlePress = () => {
            if (isCurrent) {
              togglePlayPause();
            } else {
              playTrack(track, displayTracks, idx);
            }
          };

          return (
            <ScalePressable
              key={`${track.id}_${idx}`}
              style={[
                styles.card,
                {
                  height: cardHeight,
                  borderRadius: theme.tileRadius,
                  backgroundColor: isCurrent ? theme.accentSoft : theme.cardSurface,
                  borderColor: isCurrent ? theme.accentBorder : theme.border,
                },
              ]}
              onPress={handlePress}
              scaleTo={0.96}
            >
              {track.thumbnail ? (
                <Image
                  source={{ uri: track.thumbnail }}
                  style={{
                    width: cardHeight,
                    height: cardHeight,
                    backgroundColor: theme.surfaceRaised,
                  }}
                  contentFit="cover"
                  transition={200}
                  cachePolicy="memory-disk"
                />
              ) : (
                <View
                  style={[
                    styles.placeholder,
                    {
                      width: cardHeight,
                      height: cardHeight,
                      backgroundColor: theme.surfaceRaised,
                    },
                  ]}
                >
                  <Music2 size={16} color={theme.textSubdued} />
                </View>
              )}

              <View style={styles.textWrap}>
                <Text
                  style={[
                    styles.title,
                    { color: isCurrent ? theme.accent : theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {track.title}
                </Text>
                <Text
                  style={[styles.artist, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {track.artist || 'Artist'}
                </Text>
              </View>

              {isCurrent && (
                <View style={[styles.playBadge, { backgroundColor: theme.accent }]}>
                  {isPlaying ? (
                    <Pause size={10} color={theme.onAccent} fill={theme.onAccent} />
                  ) : (
                    <Play
                      size={10}
                      color={theme.onAccent}
                      fill={theme.onAccent}
                      style={{ marginLeft: 1 }}
                    />
                  )}
                </View>
              )}
            </ScalePressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    marginBottom: 26,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  card: {
    width: CARD_WIDTH,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    paddingRight: 8,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    paddingHorizontal: 10,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.15,
    marginBottom: 1.5,
  },
  artist: {
    fontSize: 11,
    fontWeight: '400',
  },
  playBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
