# Penpal

An organic, mobile-first voice language-learning app for **Japanese (日本語)**, **French (Français)**, **Traditional Chinese (繁體中文)**, and **Henan Dialect (河南话)** built with **Expo (React Native + TypeScript)** and the **Gemini API**.

Instead of grammar drills or textbooks, Penpal lets you learn the way a child does: speak freely into your microphone to a penpal (**Haru** in Kyoto, **Camille** in Lyon, **An / 安安** in Taipei, or **Lei / 小磊** in Luoyang), see what you actually said written down right away, hear gentle natural recasts without red marks, and keep a living journal of your conversations and phrases.

## Screenshots

| Japanese · Haru (Furigana & Recast) | Traditional Chinese · An (Pinyin & Recast) | Henan Dialect · Lei (河南话 & Pinyin) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-japanese.png" alt="Japanese conversation with Haru showing Furigana and gentle recast" width="260" /> | <img src="docs/screenshots/talk-chinese.png" alt="Traditional Chinese conversation with An showing Pinyin and gentle recast" width="260" /> | <img src="docs/screenshots/talk-henan.png" alt="Henan dialect conversation with Lei in Luoyang showing Pinyin and gentle recast" width="260" /> |

| French · Camille (Tap-to-Hear) | Journal · Past Letters | Journal · Saved Phrasebook |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-french.png" alt="French conversation with Camille showing tappable words and recast" width="260" /> | <img src="docs/screenshots/journal-letters.png" alt="Journal showing saved penpal letters across all 4 languages" width="260" /> | <img src="docs/screenshots/journal-phrasebook.png" alt="Saved phrasebook with Furigana, Pinyin, and tap-to-hear audio" width="260" /> |

| Settings · Comfort Levels & API |
| :---: |
| <img src="docs/screenshots/settings.png" alt="Settings screen for Gemini API key and penpal comfort levels" width="260" /> |

## Features

- **Push-to-talk & tap-to-talk voice chat** (`expo-audio`): Hold to talk or tap to record freely, with replay of your own voice.
- **Faithful transcription + Furigana & Pinyin**: Gemini listens to your audio and writes down what you actually said — with stacked hiragana **Furigana** above Japanese kanji and tone-marked **Pinyin** above Traditional Chinese and Henan dialect characters (toggleable anytime).
- **Tap any word to hear it** (`expo-speech`): Tap individual Japanese, French, Traditional Chinese, or Henan dialect words in any bubble, recast, or saved phrase to hear them spoken immediately.
- **Gentle natural recasts & mixed-language tolerance**: Slip into English (or Standard Mandarin when practicing Henan dialect) whenever you get stuck. Your penpal writes down what you said, shows compact bridge pills, offers a warm *"Naturally:"* phrasing only when helpful, and weaves the word organically into their reply.
- **Natural voice replies**: Uses Gemini TTS (`gemini-2.5-flash-preview-tts`) wrapped as playable WAV audio with both normal and `0.75×` slow playback (including Henan dialect accent prompts), automatically falling back to device speech if unavailable.
- **Saved Journal, Phrasebook & Google Cloud Sync**: Every conversation ("letter") and bookmarked phrase is saved locally via `AsyncStorage` and can optionally sync across devices with **Firebase Authentication (Google Sign-In)** and **Cloud Firestore** while keeping your Gemini API key private on-device.
- **Comfort levels per language**: Switch independently between *Seedling (toddler-simple)*, *Growing (everyday casual)*, and *Conversational (close friend)* for Japanese, French, Traditional Chinese, and Henan dialect.

## Getting Started

### Prerequisites

- Node.js 22+ or 24 LTS
- A [Google AI Studio Gemini API key](https://aistudio.google.com/apikey)

### Install & Run

```bash
npm install
```

Optionally configure your Gemini API key (and Firebase project for Google Sign-In + cloud sync) via `.env` (you can also paste your Gemini key directly in **Settings**):

```bash
cp .env.example .env
# Set EXPO_PUBLIC_GEMINI_API_KEY=your_key_here
# Optional: set EXPO_PUBLIC_FIREBASE_* (and EXPO_PUBLIC_GOOGLE_*_CLIENT_ID for native mobile)
```

### Setting Up Firebase Google Sign-In & Cloud Sync (Optional)

Penpal works 100% offline/locally out of the box. To retain your letters, phrasebook, and per-language comfort levels across devices with your Google account:

1. Create a project in the [Firebase Console](https://console.firebase.google.com/) and register a Web app.
2. Enable **Authentication → Sign-in method → Google**.
3. Create a **Cloud Firestore** database and deploy [firestore.rules](firestore.rules) so each user can only access their own `users/{uid}/**` documents.
4. Copy the Firebase config values into `.env` (`EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, etc. — see `.env.example`).
5. For **iOS / Android**, also add your Google OAuth Client IDs (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`) in `.env`. On **Web**, Firebase Auth handles Google Sign-In directly with no extra OAuth client ID needed.
6. Open **Settings → Account & Cloud Sync** and tap **Continue with Google**. Your Gemini API key is intentionally kept local on each device and never uploaded to Firestore.

Start the Expo dev server:

```bash
npm start
```

Or launch directly on a target platform:

```bash
npm run ios
npm run android
npm run web
```

> **Tip for testing without an API key yet:** Tap **Load sample chat** on the Talk screen (or in Settings) to preview Japanese Furigana, Traditional Chinese Pinyin, French word-tap pronunciation, mixed-language bridges, gentle recasts, and the Journal immediately.

## Development & Verification

```bash
npm run typecheck
npm test
```

## Project Structure

- `src/app/_layout.tsx` — Mobile-first bottom tabs (**Talk**, **Journal**, **Settings**)
- `src/app/index.tsx` — Voice conversation screen with 4-language penpal switcher & push-to-talk flow
- `src/app/journal.tsx` — Saved penpal letters and personal phrasebook
- `src/app/settings.tsx` — Gemini API key, model settings, comfort levels, and reading aids
- `src/components/FuriganaText.tsx` — Interactive word-tap, Japanese Furigana, and Traditional Chinese Pinyin ruby renderer
- `src/components/TurnCard.tsx` — User transcript, recast, bridge pills, and penpal reply cards
- `src/components/PushToTalkDock.tsx` — Microphone recording dock (`expo-audio` + `expo-haptics`)
- `src/services/gemini.ts` — Gemini multimodal audio transcription/chat + TTS REST client
- `src/services/penpalPrompt.ts` — Organic penpal system instructions, JSON schema, and response parser
- `src/context/AuthContext.tsx` — Firebase Google Sign-In (Web popup/redirect + native `expo-auth-session`)
- `src/services/firebase.ts` — Lazy Firebase App, Auth (`AsyncStorage` persistence on native), and Firestore setup
- `src/services/firebaseSync.ts` — Bidirectional Firestore progress sync (`users/{uid}/conversations`, `phrases`, `meta/preferences`)
- `src/utils/audioWav.ts` — Cross-platform base64 & PCM-to-WAV audio utilities
- `src/utils/syncMerge.ts` — Pure offline/cloud merge, sanitization, and secret-stripping utilities
- `firestore.rules` — Per-user Cloud Firestore security rules
- `tests/penpal.test.ts` — Unit tests for WAV wrapping, base64, Furigana/Pinyin normalization, and Gemini parsing

## AI Assistance

This repository was scaffolded, designed, and implemented with AI coding assistance (**Google Antigravity** / **Gemini**) guided by human product direction and review. At runtime, the app also uses the **Google Gemini API** for multimodal audio transcription, organic language recasts, conversational replies, and text-to-speech synthesis.
