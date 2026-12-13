/**
 * GlassSurface — Real Live Frosted / Translucent / Solid Glass Component
 * - On Web: applies real CSS `backdropFilter: blur(Xpx) saturate(160%)` so live blur
 *   and opacity sliders visibly morph in real time!
 * - On Native (iOS/Android): drives expo-blur BlurView with live intensity.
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
    intensity ?? Math.max(0, Math.min(100, prefs.glassIntensity));

  const bgColor = forceDark
    ? strong
      ? `rgba(26, 26, 34, ${Math.max(0.2, prefs.glassOpacity).toFixed(2)})`
      : `rgba(18, 18, 24, ${Math.max(0.18, prefs.glassOpacity * 0.85).toFixed(2)})`
    : strong
    ? theme.glassStrongBg
    : theme.glassBg;

  const borderColor = prefs.glassSpecularRim
    ? forceDark
      ? 'rgba(255, 255, 255, 0.22)'
      : theme.glassBorder
    : 'transparent';

  const rimColor = prefs.glassSpecularRim
    ? forceDark
      ? 'rgba(255, 255, 255, 0.36)'
      : theme.glassRim
    : 'transparent';

  const blurPx = Math.round((effectiveIntensity / 100) * 28);
  const webBackdropStyle =
    Platform.OS === 'web' && prefs.glassStyle === 'frosted' && blurPx > 0
      ? ({
          backdropFilter: `blur(${blurPx}px) saturate(165%)`,
          WebkitBackdropFilter: `blur(${blurPx}px) saturate(165%)`,
        } as any)
      : undefined;

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderRadius,
          backgroundColor: bgColor,
          borderColor,
          borderWidth: prefs.glassSpecularRim ? 1 : 0,
        },
        webBackdropStyle,
        style,
      ]}
    >
      {Platform.OS !== 'web' && prefs.glassStyle === 'frosted' && effectiveIntensity > 0 && (
        <BlurView
          intensity={
            Platform.OS === 'android'
              ? Math.min(effectiveIntensity, 35)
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
    position: 'relative',
  },
  specularTopRim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.2,
  },
});
