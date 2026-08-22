# 🎵 OpenTune

<div align="center">

<img src="https://raw.githubusercontent.com/Shawaiz788/OpenTune/main/assets/images/OpenTune.png" alt="OpenTune Logo" width="180" style="border-radius: 24px; margin-bottom: 16px;" />

**A sleek, privacy-friendly, open-source music streaming and offline player built with React Native and Expo.**

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2054-000020.svg?style=flat&logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.81.5-61DAFB.svg?style=flat&logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

</div>

---

## 🌟 Overview

**OpenTune** is a modern, full-featured music streaming and offline playback application designed to provide a premium, ad-free listening experience. Built from the ground up with **React Native (New Architecture)** and **Expo SDK 54**, it combines powerful catalog discovery, synced lyrics, custom playlists, 320kbps high-fidelity audio streaming, and true offline downloads in a modern Spotify-inspired glassmorphic UI.

---

## ✨ Features

### 🎧 Pure Native Audio Playback (`expo-audio`)
- **100% Native Engine**: Powered entirely by native Android ExoPlayer and iOS AVPlayer through `expo-audio` with **zero WebViews**.
- **True Background Playback**: Keeps playing seamlessly when you switch apps, return to the home screen, or lock your phone.
- **Lock Screen & Notification Controller**: Full media notification controller on lock screen and notification shade with track metadata, artwork, play/pause, and seeking.
- **Full Player & Mini Player**: Expandable full-screen player with album art, interactive seekbar, and persistent floating mini-player across all tabs.
- **Queue Management**: Add to queue, remove tracks, clear queue, and toggle between **Shuffle**, **Repeat One**, and **Repeat All** modes.
- **Continuous Radio Discovery**: When your queue ends, OpenTune automatically fetches related radio tracks so the music never stops.
- **Haptic Feedback**: Tactile micro-vibrations for play/pause, skips, and playlist modifications using `expo-haptics`.

### 📥 100% Offline Music & Downloads
- **Offline Song Downloads**: Save full-length audio tracks (`.mp3`/`.m4a`) and album artwork directly to your device storage.
- **Zero Internet Requirement**: Downloaded tracks play directly from local storage (`file:///...`) without requiring an active internet connection.
- **Dedicated Offline Library**: Filter, search, and manage your downloaded tracks under **Library > Downloaded**.

### 🎤 Synchronized Real-time Lyrics
- **Synced Karaoke-style Lyrics**: Real-time line-by-line lyric highlighting synced to the playback timestamp.
- **Automatic Fallback**: Seamless fallback to plain-text lyrics when synchronized timestamps are unavailable.

### 🔍 Music Catalog & Exploration
- **Extensive Catalog**: Unlimited access to millions of tracks, albums, artists, and playlists powered by YouTube Music API.
- **Live Search & Autocomplete**: Real-time debounced query suggestions as you type.
- **Categorized Search Filters**: Filter search results by **Songs**, **Artists**, **Albums**, and **Playlists**.
- **Browse All Genres Grid**: Responsive 2-column genre grid featuring Pop, Hip-Hop, Rock, Indie, EDM, R&B, Lo-Fi, Bollywood, K-Pop, and more.

### 📚 Library & Personalization
- **Liked Songs**: Quick-access heart button to favorite songs into a dedicated playlist.
- **Custom Playlists**: Create, rename, edit, and organize custom playlists stored locally via `@react-native-async-storage/async-storage`.
- **Recently Played History**: Automatically logs your listening history for quick resumption.
- **Artist & Album Pages**: Rich artist discographies with top tracks, albums, singles, and related artists.

---

## 🛠️ Tech Stack & Architecture

| Layer | Technology |
|---|---|
| **Framework** | [React Native 0.81](https://reactnative.dev) + [Expo SDK 54](https://docs.expo.dev) |
| **Routing** | [Expo Router v6](https://docs.expo.dev/router/introduction/) (File-based navigation) |
| **Language** | [TypeScript 5.9](https://www.typescriptlang.org) |
| **Audio Core** | [`expo-audio`](https://docs.expo.dev/versions/v54.0.0/sdk/audio/) (Native Android ExoPlayer / iOS AVPlayer) |
| **Storage & File System** | [`expo-file-system`](https://docs.expo.dev/versions/latest/sdk/filesystem/) & `@react-native-async-storage/async-storage` |
| **Icons & Styling** | [`lucide-react-native`](https://lucide.dev), [`expo-linear-gradient`](https://docs.expo.dev/versions/latest/sdk/linear-gradient/), [`expo-blur`](https://docs.expo.dev/versions/latest/sdk/blur/) |

---

## 📁 Project Structure

```
spotify-app/
├── app/                          # Expo Router file-based screens
│   ├── (tabs)/                   # Main tab navigation
│   │   ├── index.tsx             # Home feed (Quick picks, Trending, Featured)
│   │   ├── search.tsx            # Live search & 2-column genre browser
│   │   └── library.tsx           # Playlists, Liked Songs, & Downloads
│   ├── artist/[id].tsx           # Artist profile, top songs, and discography
│   ├── album/[id].tsx            # Album details and tracklist
│   ├── playlist/[id].tsx         # Playlist view and custom playlist manager
│   ├── genre/[id].tsx            # Genre top tracks & curated playlists
│   └── _layout.tsx               # Root layout & providers
├── src/
│   ├── components/
│   │   ├── common/               # TrackRow, MediaCard, TrackOptionsSheet
│   │   ├── home/                 # MediaSection, QuickPicksGrid, GreetingHeader
│   │   ├── player/               # FullPlayer, MiniPlayer, SyncedLyrics, QueueView
│   │   └── search/               # GenreGrid (2-column responsive layout)
│   ├── context/
│   │   ├── AudioPlayerContext.tsx # 100% Native expo-audio playback engine
│   │   ├── DownloadContext.tsx   # Offline download state & tracking
│   │   └── LibraryContext.tsx    # Liked songs, custom playlists, recent history
│   ├── services/
│   │   ├── ytmusic.ts            # YouTube Music API client & search parser
│   │   ├── streaming.ts          # High-fidelity 320kbps CDN stream resolver
│   │   ├── download.ts           # Offline file downloader & cache manager
│   │   ├── lyrics.ts             # Synced (LRC) & plain text lyrics service
│   │   └── storage.ts            # Persistent local AsyncStorage service
│   └── constants/
│       ├── Colors.ts             # Theme tokens & palette
│       └── Typography.ts         # Typography styles
├── assets/images/                # App icon, splash screen, and OpenTune logo
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- [Android Studio](https://developer.android.com/studio) (for Android native builds)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Shawaiz788/OpenTune.git
   cd OpenTune
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npx expo start -c
   ```

4. **Run on Android device/emulator:**
   ```bash
   npx expo run:android
   ```

5. **Build standalone release APK:**
   ```bash
   cd android; .\gradlew assembleRelease; cd ..
   ```
   Output APK will be located at:
   `android/app/build/outputs/apk/release/app-release.apk`

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
