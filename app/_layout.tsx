import React from 'react';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { AudioPlayerProvider } from '../src/context/AudioPlayerContext';
import { LibraryProvider } from '../src/context/LibraryContext';
import { DownloadProvider } from '../src/context/DownloadContext';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../src/lib/queryClient';
import Colors from '../src/constants/Colors';

const SpotifyTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.background,
    card: Colors.card,
    text: Colors.text,
    border: Colors.border,
    primary: Colors.primary,
  },
};

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={SpotifyTheme}>
        <AudioPlayerProvider>
          <LibraryProvider>
            <DownloadProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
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
          <StatusBar style="light" backgroundColor="#121212" />
          </DownloadProvider>
        </LibraryProvider>
      </AudioPlayerProvider>
    </ThemeProvider>
    </QueryClientProvider>
  );
}
