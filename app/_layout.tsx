import React from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { PreferencesProvider, usePreferences } from '../src/context/PreferencesContext';
import { AudioPlayerProvider } from '../src/context/AudioPlayerContext';
import { LibraryProvider } from '../src/context/LibraryContext';
import { DownloadProvider } from '../src/context/DownloadContext';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../src/lib/queryClient';

export const unstable_settings = {
  anchor: '(tabs)',
};

function ThemedRootNavigator() {
  const { theme } = usePreferences();

  const navTheme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: theme.background,
      card: theme.surface,
      text: theme.text,
      border: theme.border,
      primary: theme.accent,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <AudioPlayerProvider>
        <LibraryProvider>
          <DownloadProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.background },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="settings"
                options={{ headerShown: false, animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="modal/player"
                options={{
                  presentation: 'transparentModal',
                  headerShown: false,
                  animation: 'slide_from_bottom',
                }}
              />
              <Stack.Screen
                name="artist/[id]"
                options={{ headerShown: false, animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="album/[id]"
                options={{ headerShown: false, animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="playlist/[id]"
                options={{ headerShown: false, animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="genre/[id]"
                options={{ headerShown: false, animation: 'slide_from_right' }}
              />
            </Stack>
            <StatusBar
              style={theme.isDark ? 'light' : 'dark'}
              backgroundColor={theme.background}
            />
          </DownloadProvider>
        </LibraryProvider>
      </AudioPlayerProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <PreferencesProvider>
          <ThemedRootNavigator />
        </PreferencesProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
