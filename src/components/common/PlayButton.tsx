import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Play, Pause } from 'lucide-react-native';
import Colors from '../../constants/Colors';

interface PlayButtonProps {
  isPlaying: boolean;
  onPress: () => void;
  size?: number;
  iconSize?: number;
}

export const PlayButton: React.FC<PlayButtonProps> = ({
  isPlaying,
  onPress,
  size = 52,
  iconSize = 24,
}) => {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {isPlaying ? (
        <Pause size={iconSize} color="#000000" fill="#000000" />
      ) : (
        <Play
          size={iconSize}
          color="#000000"
          fill="#000000"
          style={{ marginLeft: 2 }}
        />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
});
