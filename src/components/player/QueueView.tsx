import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Trash2, Music2, X, Radio } from 'lucide-react-native';
import { useAudioPlayer } from '../../context/AudioPlayerContext';

export const QueueView: React.FC = () => {
  const {
    currentTrack,
    queue,
    queueIndex,
    playTrack,
    removeFromQueue,
    clearQueue,
  } = useAudioPlayer();

  const upNextTracks = queue.slice(queueIndex + 1);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Up Next</Text>
        {upNextTracks.length > 0 && (
          <TouchableOpacity onPress={clearQueue} style={styles.clearButton}>
            <Trash2 size={14} color="rgba(247, 248, 250, 0.72)" />
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {currentTrack && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>NOW PLAYING</Text>
          <View style={styles.nowPlayingRow}>
            {currentTrack.thumbnail ? (
              <Image
                source={{ uri: currentTrack.thumbnail }}
                style={styles.thumbnail}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <View style={[styles.thumbnail, styles.placeholder]}>
                <Music2 size={16} color="rgba(247, 248, 250, 0.5)" />
              </View>
            )}
            <View style={styles.info}>
              <Text style={[styles.title, styles.activeText]} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
            </View>
            <View style={styles.playingPill}>
              <Radio size={14} color="#FFFFFF" />
            </View>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>NEXT IN QUEUE · {upNextTracks.length}</Text>

        {upNextTracks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              Related tracks will queue automatically when this song ends.
            </Text>
          </View>
        ) : (
          upNextTracks.map((track, relativeIndex) => {
            const actualIndex = queueIndex + 1 + relativeIndex;
            return (
              <View key={`${track.id}_${actualIndex}`} style={styles.trackRow}>
                <TouchableOpacity
                  style={styles.trackClickable}
                  onPress={() => playTrack(track, queue, actualIndex)}
                  activeOpacity={0.75}
                >
                  {track.thumbnail ? (
                    <Image
                      source={{ uri: track.thumbnail }}
                      style={styles.thumbnail}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <View style={[styles.thumbnail, styles.placeholder]}>
                      <Music2 size={16} color="rgba(247, 248, 250, 0.5)" />
                    </View>
                  )}
                  <View style={styles.info}>
                    <Text style={styles.title} numberOfLines={1}>
                      {track.title}
                    </Text>
                    <Text style={styles.artist} numberOfLines={1}>
                      {track.artist}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => removeFromQueue(actualIndex)}
                  style={styles.removeBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={17} color="rgba(247, 248, 250, 0.45)" />
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    paddingBottom: 60,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitle: {
    color: '#F7F8FA',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  clearText: {
    color: 'rgba(247, 248, 250, 0.72)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    color: 'rgba(247, 248, 250, 0.45)',
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 10,
    letterSpacing: 1.2,
  },
  nowPlayingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 16,
    padding: 10,
  },
  playingPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  trackClickable: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  thumbnail: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#1E1E24',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  title: {
    color: '#F7F8FA',
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.15,
    marginBottom: 2,
  },
  activeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  artist: {
    color: 'rgba(247, 248, 250, 0.62)',
    fontSize: 12.5,
  },
  removeBtn: {
    padding: 8,
  },
  emptyContainer: {
    paddingVertical: 26,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
  },
  emptyText: {
    color: 'rgba(247, 248, 250, 0.6)',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
});
