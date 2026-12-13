import React from 'react';
import { StyleSheet } from 'react-native';
import { Play, Pause } from 'lucide-react-native';
import { usePreferences } from '../../context/PreferencesContext';
import { ScalePressable } from './ScalePressable';

interface PlayButtonProps {
  isPlaying: boolean;
  onPress: () => void;
  size?: number;
  iconSize?: number;
}

export const PlayButton: React.FC<PlayButtonProps> = ({
  isPlaying,
  onPress,
  size = 54,
  iconSize = 24,
}) => {
  const { theme } = usePreferences();

  return (
    <ScalePressable
      style={[
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.accent,
        },
      ]}
      onPress={onPress}
      scaleTo={0.92}
    >
      {isPlaying ? (
        <Pause size={iconSize} color={theme.onAccent} fill={theme.onAccent} />
      ) : (
        <Play
          size={iconSize}
          color={theme.onAccent}
          fill={theme.onAccent}
          style={{ marginLeft: 3 }}
        />
      )}
    </ScalePressable>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.34,
    shadowRadius: 12,
  },
});
