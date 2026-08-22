import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { Trash2, Music2, X } from 'lucide-react-native';
import Colors from '../../constants/Colors';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { Track } from '../../types/music';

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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header Controls */}
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Play Queue</Text>
        {upNextTracks.length > 0 && (
          <TouchableOpacity onPress={clearQueue} style={styles.clearButton}>
            <Trash2 size={16} color={Colors.textSecondary} />
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Now Playing */}
      {currentTrack && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Now Playing</Text>
          <View style={styles.nowPlayingRow}>
            {currentTrack.thumbnail ? (
              <Image
                source={{ uri: currentTrack.thumbnail }}
                style={styles.thumbnail}
              />
            ) : (
              <View style={[styles.thumbnail, styles.placeholder]}>
                <Music2 size={16} color={Colors.textSecondary} />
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
          </View>
        </View>
      )}

      {/* Up Next List */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Next Up ({upNextTracks.length})</Text>

        {upNextTracks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              Queue is empty. Related songs will play automatically.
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
                  <X size={18} color={Colors.textSubdued} />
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
    paddingVertical: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
  },
  clearText: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginLeft: 6,
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  nowPlayingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    padding: 10,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  trackClickable: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  thumbnail: {
    width: 44,
    height: 44,
    borderRadius: 4,
    backgroundColor: Colors.cardHover,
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
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  activeText: {
    color: Colors.primary,
  },
  artist: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  removeBtn: {
    padding: 8,
  },
  emptyContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSubdued,
    fontSize: 14,
    textAlign: 'center',
  },
});
