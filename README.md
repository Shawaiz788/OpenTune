# 🎵 OpenTune

<div align="center">

<img src="https://raw.githubusercontent.com/Shawaiz788/OpenTune/main/assets/images/OpenTune.png" alt="OpenTune Logo" width="180" style="border-radius: 24px; margin-bottom: 16px;" />

**A sleek, privacy-friendly, open-source streaming and offline music player built with React Native and Expo.**

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2054-000020.svg?style=flat&logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.81.5-61DAFB.svg?style=flat&logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

</div>

---

## 🌟 Overview

**OpenTune** is a modern, full-featured music streaming and offline playback application designed to provide a premium, ad-free listening experience. Built from the ground up with **React Native (New Architecture)** and **Expo SDK 54**, it combines powerful catalog discovery, synced lyrics, custom playlists, and offline audio downloads in a modern Spotify-inspired glassmorphic UI.

---

## ✨ Features

### 🎧 Audio Playback & Engine
- **Background Playback**: Continuous background audio playback configured via native `expo-audio` (`setAudioModeAsync`).
- **Full Player & Mini Player**: Expandable full-screen player with animated album art, progress seekbar, and persistent floating mini-player across all tabs.
- **Queue Management**: Add to queue, remove tracks, clear queue, and toggle between **Shuffle**, **Repeat One**, and **Repeat All** modes.
- **Auto-Radio / Continuous Discovery**: When your queue ends, OpenTune automatically fetches related radio tracks so the music never stops.
- **Haptic Feedback**: Tactile micro-vibrations for play/pause, skips, and playlist modifications using `expo-haptics`.

### 🎤 Synchronized Real-time Lyrics
- **Synced Karaoke-style Lyrics**: Real-time line-by-line lyric highlighting synced to the playback timestamp.
- **Automatic Fallback**: Automatic retrieval of plain-text lyrics when synchronized timestamps are unavailable.

### 📥 Offline Music & Downloads
- **Offline Song Downloads**: Download full-length audio tracks (`.mp3`/`.m4a`) and album artwork directly to your device storage.
- **Resilient Multi-Mirror Resolution**: Proxied audio stream routing (`local=true`) across Invidious & Piped mirrors to eliminate Google Video 403 Forbidden IP locks.
- **Offline Management**: Filter, search, and play your downloaded music directly from the **Library > Downloaded** tab without an internet connection.

### 🔍 Music Catalog & Exploration
- **Extensive Catalog**: Unlimited access to tracks, albums, artists, and playlists powered by YouTube Music API (`YTMusicService`).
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
| **Audio Core** | [`expo-audio`](https://docs.expo.dev/versions/v54.0.0/sdk/audio/) + `react-native-youtube-iframe` |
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
│   │   ├── home/                 # MediaSection, QuickPicksGrid
│   │   ├── player/               # FullPlayer, MiniPlayer, SyncedLyrics, QueueView
│   │   └── search/               # GenreGrid (2-column responsive layout)
│   ├── context/
│   │   ├── AudioPlayerContext.tsx # Global audio playback & queue state
│   │   ├── DownloadContext.tsx   # Offline download state & tracking
│   │   └── LibraryContext.tsx    # Liked songs, custom playlists, recent history
│   ├── services/
│   │   ├── ytmusic.ts            # YouTube Music API client & search parser
│   │   ├── streaming.ts          # Multi-mirror audio stream resolver
│   │   ├── download.ts           # Offline file downloader & cache manager
│   │   ├── lyrics.ts             # Synced (LRC) & plain text lyrics service
│   │   └── storage.ts            # Persistent local AsyncStorage service
│   └── constants/
│       ├── Colors.ts             # Theme tokens & palette
│       └── Genres.ts             # Genre definitions & gradients
├── app.json                      # Expo app configuration
└── package.json                  # Dependencies & scripts
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org) (v18 or higher recommended)
- [npm](https://www.npmjs.com) or [yarn](https://yarnpkg.com)
- [Expo Go](https://expo.dev/go) app on your mobile device, or an Android/iOS emulator

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Shawaiz788/OpenTune.git
   cd OpenTune
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npx expo start
   ```

4. **Run on a device or emulator**:
   - Press **`a`** to run on an Android emulator or connected device.
   - Press **`i`** to run on an iOS simulator.
   - Scan the terminal QR code with the **Expo Go** app on your phone.

---

## 🤝 Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'feat: Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.

---

<div align="center">
Made with ❤️ for music lovers everywhere.
</div>
