# Penpal

> **AI-Generated Project Disclaimer:** This project — including its source code, UI design, and sample language content — is **AI-generated**, guided by human product direction and review. At runtime, Penpal also relies on the **Google Gemini API** for speech transcription, organic recasts, pronunciation coaching, replies, camera sign translation, and voice synthesis, so translations, cultural notes, and dialect phrasing may occasionally contain inaccuracies and should be treated as an informal learning companion rather than an authoritative reference.

An organic, mobile-first voice language-learning app for **Japanese (日本語)**, **French (Français)**, **Traditional Chinese (繁體中文)**, and **Henan Dialect (河南话)** built with **Expo (React Native + TypeScript)** and the **Gemini API**.

Instead of grammar drills, streaks, or textbooks, Penpal lets you acquire languages the way a child does: **Talk** freely into your microphone with a friendly penpal (**Haru** in Kyoto, **Camille** in Lyon, **An / 安安** in Taipei, or **Lei / 小磊** in Luoyang), **Practice** speaking aloud with gentle physical mouth-feel coaching and everyday roleplays, point **Camera Lens** at real-world signs and menus to tap any word, and keep a searchable **Journal** of your letters and phrases.

## Screenshots

| Japanese · Haru (Furigana, Recast & Mouth-Feel Cue) | 2-Level Clarification Hints ("What does X mean?") | Camera Lens (Capture & Tap-to-Select Word) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-japanese.png" alt="Japanese conversation with Haru showing Furigana, gentle recast, and collapsible mouth-feel cue" width="260" /> | <img src="docs/screenshots/talk-hints.png" alt="2-level collapsed hint drawer showing target-language clarification prompts with tappable word chips in Japanese" width="260" /> | <img src="docs/screenshots/lens-word-select.png" alt="Camera Lens frozen sign view with interactive word highlight, tooltip, Furigana, and word inspector card" width="260" /> |

| Practice · Echo & Shadow (Mouth-Feel Coaching) | Practice · Everyday Moments Roleplays | Traditional Chinese · An (Pinyin & Recast) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/practice-echo.png" alt="Practice Echo and Shadow screen with Gemini mouth-feel speech coaching spotlight" width="260" /> | <img src="docs/screenshots/practice-moments.png" alt="Practice Everyday Moments roleplay cards with Furigana pocket phrases" width="260" /> | <img src="docs/screenshots/talk-chinese.png" alt="Traditional Chinese conversation with An showing Pinyin and gentle recast" width="260" /> |

| Henan Dialect · Lei (河南话 & Pinyin) | French · Camille (Tap-to-Hear) | Journal · Searchable Letters |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-henan.png" alt="Henan dialect conversation with Lei in Luoyang showing Pinyin and gentle recast" width="260" /> | <img src="docs/screenshots/talk-french.png" alt="French conversation with Camille showing tappable words and recast" width="260" /> | <img src="docs/screenshots/journal-letters.png" alt="Searchable Journal showing saved penpal letters and Everyday Moment badges across all 4 languages" width="260" /> |

| Journal · Phrasebook & Familiarity | Settings · Comfort Levels, Cloud Sync & Aids |
| :---: | :---: |
| <img src="docs/screenshots/journal-phrasebook.png" alt="Saved phrasebook with Furigana, Pinyin, soft familiarity pills, source badges, and Practice aloud handoff" width="260" /> | <img src="docs/screenshots/settings.png" alt="Settings screen for Google cloud sync, Gemini API key, comfort levels, and reading, voice, and Lens aids" width="260" /> |

## Features

- **Talk — Organic Voice Conversations (`expo-audio`)**:
  - **Dual push-to-talk & tap-to-talk** with cancel (`✕`), quiet-place keyboard fallback, and replay of your own voice.
  - **Faithful transcription + Furigana & Pinyin**: Gemini writes down what you actually said — with toggleable hiragana **Furigana** above Japanese kanji and tone-marked **Pinyin** above Traditional Chinese and Henan dialect characters — and every individual word is tappable to hear pronounced aloud.
  - **Gentle natural recasts & mixed-language bridges**: Slip into English (or Standard Mandarin when practicing Henan dialect) whenever you get stuck. Your penpal shows compact bridge pills, offers a sage *"Naturally:"* phrasing only when helpful, and weaves the word organically into their reply.
  - **2-level collapsed clarification hints**: Stays hidden behind the dock lightbulb button so you try speaking first. **Level 1** helps you stay in-language by slotting words from your penpal's last message into *"What does X mean?"*, repeat, and slower prompts; **Level 2** sits behind a second toggle for spoken inspiration only (never one-tap auto-send).
  - **Voice-only Sound & mouth-feel cues**: Optional collapsed physical tongue, lip, breath, and tone pointers when Gemini hears a helpful articulation opportunity in your voice — never on typed messages, never with numeric scores or red X marks.
  - **Natural voice replies & Letter Takeaways**: Gemini TTS (`gemini-2.5-flash-preview-tts`) wrapped as playable WAV with `1.0×` and `0.75×` slow playback (falling back seamlessly to `expo-speech`), plus a **Letter Takeaways** sheet collecting words you bridged, natural recasts, and memorable phrases to bookmark or practice aloud.
- **Practice Studio — 4 Calm, Non-Gamified Modes**:
  - **Echo & Shadow**: Listen (`1.0×` / `0.75×`), record yourself, compare your voice side-by-side against native playback, and receive warm Gemini multimodal **mouth-feel coaching** (`soundSpotlights`) — plus an offline coaching preview.
  - **16 Everyday Moments** (4 per penpal): Immersive everyday scenes (Kyoto rainy-day café, Lyon boulangerie, Taipei night market, Luoyang hulatang breakfast, and more) with tap-to-hear **Pocket Phrases** that step directly into a Talk conversation with a collapsible scenario banner.
  - **Gentle Recall (*Say It Your Way*)**: Cue-first spoken recall with progressive hints and soft familiarity states (`New` → `Warming up` → `Feels natural`).
  - **Listen & Catch**: Ear-first listening practice with normal/slow playback and veiled script + meaning reveal.
- **Camera Lens — Real-World Signs & Tap-to-Select Words (`expo-camera` + `expo-image-picker`)**:
  - **Live instant translation** in the camera viewfinder (toggleable on/off) with floating translation pills.
  - **Capture & pick any word** (or choose a photo from your library): Freeze the frame and tap any highlighted word on the image for Furigana/Pinyin, `1.0×` / `0.75×` audio, cultural notes, Phrasebook saving, and *"Ask [Penpal] about this"* handoff straight into Talk.
  - **8 offline interactive sample signs** (2 per language) so you can explore Lens immediately on Web, simulators, or without an API key.
- **Searchable Journal & Familiarity Phrasebook**:
  - Search across past letters (with **Moment** roleplay badges) and saved phrases by script, reading, or meaning.
  - Filter phrases by language and soft familiarity (`New`, `Warming up`, `Feels natural`), see where each phrase came from (`Talk`, `Lens`, `Practice`), cycle familiarity gently on tap, or tap **Practice aloud** to jump straight into Echo Studio.
- **Settings, Comfort Levels & Optional Cloud Sync**:
  - Independent comfort levels (*Seedling*, *Growing*, *Conversational*) per language, toggles for Furigana/Pinyin, default meaning peek, mouth-feel tips, and Camera Lens live scan.
  - 100% local-first via `AsyncStorage`, with optional **Firebase Authentication (Google Sign-In)** and **Cloud Firestore** sync across devices while keeping your Gemini API key private on-device.

## Getting Started

### Prerequisites

- Node.js 22+ or 24 LTS
- A [Google AI Studio Gemini API key](https://aistudio.google.com/apikey)

### Install & Run

```bash
npm install
make env-init   # Creates your single gitignored .env file from .env.example
```

Edit `.env` to add your Gemini API key (and optional Firebase / Google OAuth config), then start the Expo dev server:

```bash
npm start
```

Or launch directly on a target platform:

```bash
npm run ios
npm run android
npm run web
```

> **Tip for testing without an API key yet:** Tap **Load sample chat** on the Talk screen (or in Settings), open **Samples** in Camera Lens, or try **Preview mouth-feel coaching** and **Moments** in Practice to explore Furigana, Pinyin, 2-level clarification hints, interactive word overlays, recasts, and the Journal immediately offline.

## Configuration & Local Secrets

All Penpal runtime and build-time configuration lives in **one single gitignored `.env` file** at the repository root (bootstrapped from [`.env.example`](.env.example)).

### Quick Setup

```bash
make env-init   # Copies .env.example -> .env if .env does not already exist
```

Open `.env` and fill in the keys you need. `.env` (along with `.env*.local`, and native Firebase config files `google-services.json` and `GoogleService-Info.plist` if you ever place them in the repo) is listed in [`.gitignore`](.gitignore) so local credentials are never accidentally committed.

- **Dev server & Web export (`npm start`, `npx expo export`)**: Expo reads `.env` automatically.
- **Standalone APK builds (`make apk`, `make apk-debug`, `make apk-clean`)**: `scripts/build-apk.sh` automatically loads non-empty `EXPO_PUBLIC_*` variables from `.env` (without overwriting any variables already exported in your shell) and prints **redacted** status lines — raw API keys are never echoed.

### Environment Variables Reference (`.env`)

| Variable | Category | Required? | What It Enables |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_GEMINI_API_KEY` | Gemini API (BYOK) | Optional *(can also be entered in Settings)* | Pre-populates your Gemini API key for Talk voice/text turns, organic recasts, Fluency/Vibe Meter, Concept Notes, mouth-feel speech coaching, Level Check-In, Camera Lens translation, and Gemini TTS voice replies. Stays local on-device and is never uploaded to Firestore. |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase Web SDK | Optional *(needed for Cloud Sync)* | Firebase project Web API key used to initialize Firebase Auth & Cloud Firestore. |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Web SDK | Optional *(defaults to `<projectId>.firebaseapp.com`)* | Firebase Auth domain used during Google Sign-In OAuth redirects. |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Firebase Web SDK | Optional *(needed for Cloud Sync)* | Firebase project ID targeting your Auth and per-dialect Cloud Firestore database. |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase Web SDK | Optional | Firebase storage bucket from your Firebase Web app configuration. |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase Web SDK | Optional | Firebase messaging sender ID from your Firebase Web app configuration. |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Firebase Web SDK | Optional *(needed for Cloud Sync)* | Firebase Web app ID. Required together with `EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_FIREBASE_PROJECT_ID` to enable Google Sign-In & Cloud Firestore sync. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Native Google OAuth | Optional *(iOS/Android Google Sign-In)* | Google OAuth Web Client ID used by `expo-auth-session` on iOS/Android (also acts as fallback if platform-specific IDs are unset; Web uses Firebase Auth directly). |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Native Google OAuth | Optional *(iOS Google Sign-In)* | Google OAuth iOS Client ID for native iOS Google Sign-In. |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Native Google OAuth | Optional *(Android / APK Google Sign-In)* | Google OAuth Android Client ID for native Android & sideloaded APK Google Sign-In. |

### Setting Up Firebase Google Sign-In & Cloud Sync (Optional)

Penpal works 100% offline/locally out of the box. To retain your letters, phrasebook familiarity, flashcard progress, and per-dialect comfort levels across devices with your Google account:

1. Create a project in the [Firebase Console](https://console.firebase.google.com/) and register a Web app.
2. Enable **Authentication → Sign-in method → Google**.
3. Create a **Cloud Firestore** database and deploy [firestore.rules](firestore.rules) so each user can only access their own `users/{uid}/**` documents.
4. Paste the Firebase Web SDK values (`EXPO_PUBLIC_FIREBASE_*`) into your single `.env` file.
5. For **iOS / Android**, also add your Google OAuth Client IDs (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`) to `.env`. On **Web**, Firebase Auth handles Google Sign-In directly with no extra OAuth client ID needed.
6. Open **Settings → Account & Cloud Sync** and tap **Continue with Google**. Your Gemini API key is intentionally kept local on each device and never uploaded to Firestore.

### Building a Standalone Android APK

All APK build commands automatically read your gitignored `.env` file via `scripts/build-apk.sh`:

```bash
# 1. Create your single gitignored .env (if not already created) and fill in your keys
make env-init

# 2. Verify Node, JDK 17+, Android SDK, app.json, and redacted .env detection
make apk-check

# 3. Build a standalone, sideloadable release APK (./penpal.apk) with .env auto-injected
make apk

# Optional: build a debug APK that connects to Metro (./penpal.apk)
make apk-debug

# Optional: clean-regenerate android/ via Expo CNG and rebuild standalone release APK
make apk-clean

# Optional: build an internal sideloadable APK in the cloud via Expo EAS (no local Android SDK needed)
npx eas-cli@latest env:push --path .env   # Sync your gitignored .env values to EAS once
make apk-eas
```

## Development & Verification

```bash
npm run typecheck
npm test
```

## Project Structure

### Screens (`src/app/`)
- `src/app/_layout.tsx` — Mobile-first 5-tab navigator (**Talk**, **Practice**, **Lens**, **Journal**, **Settings**)
- `src/app/index.tsx` — Talk screen with 4-language penpal switcher, voice/text flow, Moment banner, Lens handoff, Takeaways modal, and 2-level hints
- `src/app/practice.tsx` — Practice Studio screen (**Echo**, **Moments**, **Recall**, **Listen**)
- `src/app/camera.tsx` — Camera Lens screen (live instant translation, photo capture/library picker, interactive word overlays, offline samples)
- `src/app/journal.tsx` — Searchable saved penpal letters and familiarity-tracked personal phrasebook
- `src/app/settings.tsx` — Account & Cloud Sync, Gemini API key & models, comfort levels, and reading/voice/Lens toggles

### UI Components (`src/components/`)
- `src/components/FuriganaText.tsx` — Interactive word-tap, Japanese Furigana, and Chinese/Henan Pinyin ruby renderer
- `src/components/TurnCard.tsx` — User transcript, bridge pills, gentle recast, collapsible voice mouth-feel cue, and penpal reply cards
- `src/components/PushToTalkDock.tsx` — Dual push-to-talk / tap-to-talk microphone dock (`expo-audio` + `expo-haptics`) with hints toggle
- `src/components/ReplySparksDrawer.tsx` — Collapsed 2-level progressive hint drawer (target-language clarification + spoken-inspiration reply ideas)
- `src/components/MomentBanner.tsx` — Collapsible Everyday Moment scenario header and tap-to-hear Pocket Phrases in Talk
- `src/components/LetterTakeawaysModal.tsx` — Modal collecting bridged words, natural recasts, and memorable phrases from a conversation
- `src/components/EchoStudio.tsx` — Echo & Shadow voice practice with side-by-side playback and mouth-feel coaching (`PracticeCoachingCard`)
- `src/components/MomentsGrid.tsx` — Everyday Moments roleplay cards across all 4 penpals
- `src/components/RecallDeck.tsx` — Gentle Recall (*Say It Your Way*) deck with spoken evaluation and soft familiarity pills
- `src/components/ListenCatchCard.tsx` — Ear-first Listen & Catch comprehension cards
- `src/components/CameraWordOverlay.tsx` — Live translation pills and frozen captured/sample tap-to-select word overlays
- `src/components/WordInspectorCard.tsx` — Tapped word inspector with Furigana/Pinyin, audio, save to phrasebook, and *"Ask [Penpal]"* handoff
- `src/components/SampleSignCanvas.tsx` — Offline tactile sign/menu canvas aligned to `0..1000` word boxes

### Core Engine, Data, Context & Tests
- `src/types/penpal.ts` — Shared TypeScript types across Talk, Practice, Camera Lens, Journal, and Sync
- `src/constants/penpals.ts` — Penpal personas, starter greetings, defaults, and sample conversations
- `src/constants/practiceData.ts` — 16 Everyday Moments, curated Echo phrases, clarification hint builders, and offline coaching demos
- `src/constants/cameraSamples.ts` — 8 offline 4-language Camera Lens sample signs with aligned bounding boxes
- `src/constants/theme.ts` — Warm stationery design tokens (light & dark themes)
- `src/context/AuthContext.tsx` & `src/context/PenpalContext.tsx` — Firebase Google Sign-In, local persistence, cross-tab handoffs, and automatic cloud sync
- `src/hooks/use-theme.ts`, `src/hooks/use-color-scheme.ts`, & `src/hooks/use-color-scheme.web.ts` — Theme & color-scheme hooks
- `src/services/gemini.ts` & `src/services/penpalPrompt.ts` — Talk multimodal audio/text turns, TTS synthesis, system prompts, and JSON parser
- `src/services/geminiPractice.ts` & `src/services/practicePrompt.ts` — Practice mouth-feel coaching, Level 2 reply sparks, and letter takeaway extraction
- `src/services/cameraTranslation.ts` — Gemini Vision camera translation schema, prompts, parser, and REST client
- `src/services/audioFiles.ts`, `src/services/speech.ts`, & `src/services/storage.ts` — Local audio files, unified playback coordinator, and `AsyncStorage` helpers
- `src/services/firebase.ts`, `src/services/firebaseSync.ts`, & `firestore.rules` — Optional Firebase Auth, bidirectional Firestore sync, and per-user security rules
- `src/utils/audioWav.ts`, `src/utils/cameraGeometry.ts`, & `src/utils/syncMerge.ts` — Pure-TS base64/WAV wrapping, `0..1000` box projection & hit-testing, and cloud merge/sanitization utilities
- `tests/ts-loader.mjs`, `tests/penpal.test.ts`, `tests/camera.test.ts`, & `tests/practice.test.ts` — Node 24 TypeScript test loader and unit test suites

## AI-Generated Project & Runtime AI Disclosure

This project — including its source code, architecture, UI design, and offline sample language content — is **AI-generated**, guided by human product direction and review (**Google Antigravity** / **Gemini**).

At runtime, Penpal uses the **Google Gemini API** for multimodal audio transcription, organic language recasts, fluency/vibe reflections, cultural/idiom notes, mouth-feel speech coaching, level check-ins, conversational replies, Camera Lens vision sign translation, and text-to-speech synthesis. Because both the project and its live conversational feedback are AI-generated, translations, readings, and dialect expressions may occasionally be imperfect — always verify critical translations independently.
