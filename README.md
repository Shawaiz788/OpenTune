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

**OpenTune** is a modern, full-featured music streaming and offline playback application designed to provide a premium, ad-free listening experience. Built from the ground up with **React Native (New Architecture)** and **Expo SDK 54**, it combines resilient multi-tier audio streaming, adaptive bitrate control, synced lyrics, custom playlists, SponsorBlock non-music skipping, and true offline downloads in a sleek **Liquid Glass over Artwork** UI.

---

## ✨ Features

### 🎧 Resilient Native Audio Streaming (`expo-audio`)
- **Multi-Tier Direct Stream Resolver**: Resolves exact-match audio streams through an ordered no-PoToken InnerTube client fallback chain (`ANDROID_VR`, `VISIONOS`, `IOS`, `ANDROID`, Samsung `TVHTML5` with 403 warm-up probing, and Embedded), backed by verified 320kbps Saavn mirrors and public Piped/Invidious fallbacks.
- **Zero-Interrupter Playback Engine**: Powered by native Android ExoPlayer and iOS AVPlayer (`expo-audio`) with a startup stall watchdog, 3-attempt position-preserving auto-recovery, 50-minute expiry-aware stream caching, and background next-track prefetching.
- **Adaptive Quality (`BandwidthWatch`)**: Automatically monitors real load latency and stalls, stepping down quality smoothly on slow networks and recovering only after 4 consecutive fast tracks — plus manual **Auto / High / Medium / Low** selection right inside the player.
- **SponsorBlock Integration**: Automatically skips `music_offtopic` non-music intros, outros, and skits once per playback.
- **Liquid Glass Player & Floating Dock**: Full-bleed pre-blurred ambient artwork backdrop, living breathing album art with swipe-to-skip gestures, anti-bounce seek scrubber, swipeable floating glass mini-player, and floating glass capsule navigation dock.
- **True Background Playback & Lock Screen Controls**: Full media notification controller with track metadata, artwork, play/pause, and next/previous track skipping.
- **Queue & Endless Radio**: Full queue management, Shuffle, Repeat One/All, and automatic related-track radio queueing.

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

## 🙏 Credits & Acknowledgements

- **[Square](https://github.com/Lelonio/Square)** by **[Lelonio](https://github.com/Lelonio)** (`GPL-3.0-or-later`): OpenTune's resilient streaming architecture (symbolic queue items, multi-client InnerTube fallback chain, `TVHTML5` 403 warm-up probing, `BandwidthWatch` adaptive quality stepping, position-preserving 3-attempt error recovery, next-track prefetching, edit-type matching guard, thumbnail upscaling, and SponsorBlock `music_offtopic` skipping) and its **Liquid Glass over Artwork** UI design direction (obsidian canvas, frosted glass pills, floating navigation dock, ambient blurred artwork backdrop, breathing album cover, swipe-to-skip gestures, and anti-bounce scrubbing) were heavily inspired by Square. All code in OpenTune is an independent clean-room TypeScript / React Native implementation.
- **[Metrolist](https://github.com/mostafaalagamy/Metrolist)** for documenting modern InnerTube client specifications and fallback orders.
- **[LRCLIB](https://lrclib.net)** & **[SponsorBlock](https://sponsor.ajay.app)** for open, community-driven lyrics and segment APIs.

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
