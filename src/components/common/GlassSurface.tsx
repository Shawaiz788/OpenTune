/**
 * GlassSurface — Live-configurable Frosted / Translucent / Solid surface
 * Reads user's Glass & Appearance settings from PreferencesContext.
 */
import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { usePreferences } from '../../context/PreferencesContext';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  strong?: boolean;
  borderRadius?: number;
  forceDark?: boolean;
}

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  style,
  intensity,
  strong = false,
  borderRadius = 20,
  forceDark = false,
}) => {
  const { prefs, theme } = usePreferences();
  const isDark = forceDark || theme.isDark;

  const effectiveIntensity =
    intensity ?? Math.max(10, Math.min(80, prefs.glassIntensity));

  const bgColor = forceDark
    ? strong
      ? 'rgba(28, 28, 34, 0.84)'
      : 'rgba(20, 20, 25, 0.78)'
    : strong
    ? theme.glassStrongBg
    : theme.glassBg;

  const borderColor = forceDark ? 'rgba(255, 255, 255, 0.14)' : theme.glassBorder;
  const rimColor = prefs.glassSpecularRim
    ? forceDark
      ? 'rgba(255, 255, 255, 0.22)'
      : theme.glassRim
    : 'transparent';

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderRadius,
          backgroundColor: bgColor,
          borderColor,
        },
        style,
      ]}
    >
      {prefs.glassStyle === 'frosted' && (
        <BlurView
          intensity={
            Platform.OS === 'android'
              ? Math.min(effectiveIntensity, 28)
              : effectiveIntensity
          }
          tint={isDark ? 'dark' : 'light'}
          experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          style={StyleSheet.absoluteFill}
        />
      )}
      {prefs.glassSpecularRim && (
        <View
          pointerEvents="none"
          style={[
            styles.specularTopRim,
            {
              backgroundColor: rimColor,
              borderTopLeftRadius: borderRadius,
              borderTopRightRadius: borderRadius,
            },
          ]}
        />
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth * 1.4,
    position: 'relative',
  },
  specularTopRim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },
});
