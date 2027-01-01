# Penpal

> **AI-Generated Project Disclaimer:** This project — including its source code, UI design, character art, and offline sample language content — is **AI-generated**, guided by human product direction and review (**Google Antigravity** / **Gemini**). At runtime, Penpal also relies on the **Google Gemini API** for speech transcription, organic recasts, fluency/vibe reflections, concept & idiom notes, pronunciation coaching, level check-ins, replies, camera sign translation, and voice synthesis, so translations, readings, and dialect phrasing may occasionally contain inaccuracies and should be treated as an informal learning companion rather than an authoritative reference.

An organic, mobile-first voice language-learning app for **21 languages, dialects & regional accents** — **Japanese (Kyoto, Tokyo, Osaka, Kyushu)**, **French**, **Traditional Chinese**, **Henan Dialect**, **Cantonese**, **Korean**, **Spanish**, **German**, **English (US, UK, Cajun, Texan, Valley Girl)**, **Imperial Chinese (古風文言)**, plus **4 hidden Back-Alley Bonus** personas (**Street Chinese · 流氓中文**, **Domineering CEO · 霸道总裁**, **Southside English**, and **Italian Mobster**) — built with **Expo (React Native + TypeScript)** and the **Gemini API**.

Instead of grammar drills, streaks, or textbooks, Penpal lets you acquire languages the way a child does: **Talk** freely into your microphone with whimsical Ghibli-inspired penpals, **Practice** speaking aloud with gentle physical mouth-feel coaching, Vocab Flashcards, Conjugation Muscle, and Everyday Moments roleplays, point **Camera Lens** at real-world signs and menus to tap any word, and keep a searchable **Journal** of your letters and phrases — all with explanations in your chosen **Native Language** (`en`, `zh-TW`, `zh-CN`, `ja`, `fr`, `ko`, `es`, `de`, or `yue`).

## Supported Languages, Dialects & Penpals

Switch between penpals effortlessly via the compact **Penpal Dropdown**, or toggle dialects in and out anytime with **Swap Dialects** — your per-dialect letters, phrases, and flashcard mastery always stay safely preserved locally and in Cloud Firestore.

| Code | Language / Dialect | Penpal | City | Reading Aid & Signature Focus |
| --- | --- | --- | --- | --- |
| `ja` | Japanese (`日本語`) | Haru (`ハル`) | Kyoto | Hiragana **Furigana** above kanji · everyday Kyoto warmth |
| `ja-TYO` | Japanese · Tokyo (`東京弁・標準語`) | Aoi (`アオイ`) | Tokyo | Hiragana **Furigana** · crisp Tokyo/Kanto cadence & casual endings |
| `ja-OSA` | Japanese · Osaka (`大阪弁`) | Daiki (`ダイキ`) | Osaka | Hiragana **Furigana** · lively Kansai banter (`ほんま`, `めっちゃ`, `〜やん`) |
| `ja-KYU` | Japanese · Kyushu (`九州弁・博多弁`) | Mio (`ミオ`) | Fukuoka | Hiragana **Furigana** · warm Hakata-ben (`ばり`, `〜けん`, `よか`) |
| `fr` | French (`Français`) | Camille | Lyon | Word-level tap-to-hear + **Conjugation Muscle** spoken verbs |
| `zh-TW` | Traditional Chinese (`繁體中文`) | An (`安安`) | Taipei | Tone-marked **Pinyin** · strictly Traditional Chinese & Taipei phrasing |
| `zh-HEN` | Henan Dialect (`河南话`) | Lei (`小磊`) | Luoyang | Tone-marked **Pinyin** · warm Zhongyuan dialect (`中`, `俺`, `得劲`) |
| `yue` | Cantonese (`粵語`) | Wing (`阿Wing`) | Hong Kong | Tone-numbered **Jyutping (`粵拼`, 1–6)** · strictly Traditional HK Cantonese |
| `ko` | Korean (`한국어`) | Minji (`민지`) | Seoul | Word-level Hangul · friendly Seoul `해요체` & everyday slang |
| `es` | Spanish (`Español`) | Sofía | Mexico City | Word-level tap-to-hear + **Conjugation Muscle** · CDMX warmth |
| `de` | German (`Deutsch`) | Lukas | Berlin | Word-level tap-to-hear + **Conjugation Muscle** · Berlin concepts (`Feierabend`, `Späti`) |
| `en-US` | English · US (`English · US`) | Maya | Brooklyn | General American / Brooklyn accent coaching (flap-`t`, rhotic `r`) |
| `en-GB` | English · UK (`English · UK`) | Oliver | London | Southern British / London accent coaching (crisp `t`, non-rhotic `r`) |
| `en-CAJ` | Cajun English (`Cajun English`) | Beau | Lafayette, LA | Warm Acadiana bayou cadence & Cajun-French heritage (`lagniappe`, `cher`) |
| `en-TX` | Texan English (`Texan English`) | Wyatt | Austin, TX | Easygoing Texas drawl (`y’all`, `fixin’ to`, `reckon`) |
| `en-VAL` | Valley Girl (`Valley Girl`) | Becky | Sherman Oaks, CA | Upbeat SoCal Valley cadence & uptalk (`literally`, `totally`, `as if`) |
| `zh-CL` | Imperial Chinese (`古風文言`) | Moqing (`墨卿`) | Chang’an | Tone-marked **Pinyin (`拼音`)** · Traditional Chinese chéngyǔ **Idiom & Lore** cards |
| `zh-LM` *(hidden bonus)* | Street Chinese (`流氓中文`) | Fei (`飞哥`) | Back-Alley BBQ | Tone-marked **Pinyin** · playful urban skewer-stall banter *(unlock via Settings footer Easter egg)* |
| `zh-DJ` *(hidden bonus)* | Domineering CEO (`霸道总裁`) | Shen (`沈总`) | Shanghai | Tone-marked **Pinyin** · dramatic C-drama CEO banter |
| `en-STR` *(hidden bonus)* | Southside English (`Southside English`) | Trey | Chicago | Relaxed Southside rhythm, slang & consonant flow |
| `en-MOB` *(hidden bonus)* | Italian Mobster (`Italian Mobster`) | Sal | Bensonhurst, NY | Classic theatrical old-school Brooklyn mobster cadence & idioms |

## Screenshots

| 21 Ghibli Penpals · Dropdown & Swap Dialects | Japanese · Haru (Furigana, Recast & Accent Hint) | 2-Level Hints (`Haru` Confused Expression) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/dropdown-penpals.png" alt="PenpalDropdown showing Ghibli-inspired portraits grouped by language family including Kyoto, Tokyo, Osaka, and Kyushu" width="260" /> | <img src="docs/screenshots/talk-japanese.png" alt="Japanese conversation with Haru showing Furigana, gentle recast, local upgrade, and collapsible accent hint" width="260" /> | <img src="docs/screenshots/talk-hints.png" alt="2-level collapsed hint drawer with Ask how to say and Haru showing a thoughtful confused expression" width="260" /> |

| Location-Aware Starters & Topic Shuffle | Penpal Profile · Memory & Delete Chat | Camera Lens (Capture & `Haru` Surprised Inspector) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-location-starter.png" alt="Aoi in Tokyo opening a fresh chat using the learner's opt-in local context with Try another topic button" width="260" /> | <img src="docs/screenshots/penpal-profile.png" alt="Penpal profile sheet showing bio, organically decaying memories, accent guide, and Delete chat button" width="260" /> | <img src="docs/screenshots/lens-word-select.png" alt="Camera Lens frozen sign view with interactive word highlight, Furigana, and Haru surprised expression in the word inspector" width="260" /> |

| Practice · Echo & Shadow (Mouth-Feel Coaching) | Practice · Conjugation Muscle & Pattern Chips | Practice · Everyday Moments Roleplays |
| :---: | :---: | :---: |
| <img src="docs/screenshots/practice-echo.png" alt="Practice Echo and Shadow screen with reactive penpal portrait and mouth-feel speech coaching preview" width="260" /> | <img src="docs/screenshots/practice-conjugation.png" alt="Practice Conjugation Muscle spoken verb reflex card flipped to show tappable 4-form pattern chips" width="260" /> | <img src="docs/screenshots/practice-moments.png" alt="Practice Everyday Moments roleplay cards with tap-to-hear pocket phrases" width="260" /> |

| Imperial Chinese · Moqing (Idiom & Lore Notes) | Traditional Chinese · An (Pinyin & Cultural Concepts) | Henan Dialect · Lei (河南话 & Pinyin) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-imperial-chinese.png" alt="Classical Imperial Chinese conversation with Moqing showing Traditional Chinese, tone-marked Pinyin, and chéngyǔ Idiom and Lore notes" width="260" /> | <img src="docs/screenshots/talk-chinese.png" alt="Traditional Chinese conversation with An showing Pinyin and cultural concepts" width="260" /> | <img src="docs/screenshots/talk-henan.png" alt="Henan dialect conversation with Lei in Luoyang showing Pinyin and local expressions" width="260" /> |

| French · Camille (Tap-to-Hear & Concepts) | Journal · Searchable Letters | Journal · Phrasebook & Familiarity |
| :---: | :---: | :---: |
| <img src="docs/screenshots/talk-french.png" alt="French conversation with Camille showing tappable words and cultural concepts" width="260" /> | <img src="docs/screenshots/journal-letters.png" alt="Searchable Journal showing saved penpal letters across dialects" width="260" /> | <img src="docs/screenshots/journal-phrasebook.png" alt="Saved phrasebook with Furigana, soft familiarity pills, source badges, and Practice aloud handoff" width="260" /> |

| Settings · 9-Locale UI, 5 Levels & Cloud Sync |
| :---: |
| <img src="docs/screenshots/settings.png" alt="Settings screen with 9-locale UI picker, 5-level comfort selector, penpal manager, Local Context, and E2EE Cloud Sync" width="260" /> |

## Features

- **Talk — Organic Voice Conversations (`expo-audio`)**:
  - **Scalable Penpal Dropdown & Dynamic Ghibli-Style Portraits (`PenpalAvatar`)**: Family-grouped penpal selector with hand-painted character portraits that dynamically react across **5 expressions** (`happy`, `listening`, `talking`, `confused`, `surprised`) as you record, listen to replies, open hints, or spot words with Lens — plus a **Swap Dialects** toggle manager that keeps hidden dialects' history intact.
  - **Dual push-to-talk & tap-to-talk + Optional Echo-First Mode (`Echo 1st`)**: Hold or tap to speak, cancel (`✕`), use the quiet-place keyboard fallback, or enable **Echo Before Reply** to shadow your penpal's sentence aloud before recording your own response.
  - **Faithful transcription + Furigana, Pinyin & Jyutping (`粵拼`)**: Gemini writes down what you actually said — with toggleable hiragana **Furigana** above Japanese kanji, tone-marked **Pinyin** above Chinese characters, and tone-numbered **Jyutping (1–6)** above Cantonese — and every word is individually tappable to hear aloud.
  - **4-Step Organic Fluency / Vibe Meter & Universal Concept / Idiom Notes**: Warm persona-aware naturalness reflections (`Finding words` → `Textbook/Formal` → `Conversational` → `Like a local`, with optional local-flavor upgrade ideas — zero numeric scores or red X marks) plus collapsible **Concept / Idiom / Dialect / Slang / Accent** cards written in your chosen **Native / Explanation Language**.
  - **Gentle natural recasts & mixed-language bridges**: Mix in your native language whenever you get stuck. Your penpal displays compact bridge pills, offers a sage *"Naturally:"* phrasing only when helpful, and weaves the word organically into their reply.
  - **2-level collapsed clarification hints**: Stays hidden behind the dock lightbulb button so you try speaking first. **Level 1** lets you stay in-language by slotting words from your penpal's last message into *"What does X mean?"*, repeat, and slower prompts; **Level 2** sits behind a second toggle for spoken inspiration only (never one-tap auto-send).
  - **Voice-only Sound & mouth-feel cues**: Optional collapsed physical tongue, lip, breath, and tone pointers when Gemini hears an actionable articulation opportunity in your voice — never on typed messages, never with numeric scores or IPA lectures.
  - **1-Minute Organic Voice Level Check-In (`LevelCheckModal`)**: Three escalating, zero-pressure voice prompts (with quiet text fallback and guilt-free skip) assessed by Gemini (or offline) to match each penpal's pace automatically.
  - **Natural voice replies & Letter Takeaways**: Gemini TTS (`gemini-3.8-flash-tts`) with dialect-specific tone cues wrapped as playable WAV (`1.0×` and `0.75×` slow playback, with automatic `expo-speech` fallback), plus a **Letter Takeaways** sheet collecting bridged words, recasts, and key phrases.
- **Practice Studio — 5 Calm, Non-Gamified Modes**:
  - **Echo & Shadow**: Listen (`1.0×` / `0.75×`), record yourself, compare side-by-side against native playback, and receive warm Gemini multimodal **mouth-feel coaching** (`soundSpotlights`) — plus an offline coaching preview.
  - **Vocab Flashcards & Conjugation Muscle (`Cards`)**: Tactile flip-card decks (7 high-frequency phrases per penpal) plus a spoken **Conjugation Muscle** reflex deck with tappable 4-form audio chips for inflected languages (**French**, **Spanish**, and **German**), tracked with non-regressing familiarity (`New` → `Warming up` → `Feels natural`).
  - **52 Everyday Moments** (4 per penpal): Immersive everyday scenes (Kyoto café, Lyon boulangerie, Taipei night market, Luoyang hulatang, Hong Kong dim sum, Seoul pocha, CDMX taquería, Berlin Späti, Brooklyn bagel run, London pub, Louisiana crawfish boil, Chang’an tea pavilion, and more) with tap-to-hear **Pocket Phrases** launching directly into Talk.
  - **Gentle Recall (*Say It Your Way*)**: Cue-first spoken recall with progressive hints and soft familiarity tracking.
  - **Listen & Catch**: Ear-first listening practice with normal/slow playback and veiled script + meaning reveal.
- **Camera Lens — Real-World Signs & Tap-to-Select Words (`expo-camera` + `expo-image-picker`)**:
  - **Live instant translation** in the camera viewfinder (toggleable on/off) with floating translation pills.
  - **Capture & pick any word** (or pick a photo from your library): Freeze the frame and tap any highlighted word for Furigana/Pinyin/Jyutping, `1.0×` / `0.75×` audio, cultural notes in your native language, Phrasebook saving, and *"Ask [Penpal] about this"* handoff straight into Talk.
  - **26 offline interactive sample signs** (2 per language/dialect) so you can explore Lens immediately on Web, simulators, or without an API key.
- **Searchable Journal & Familiarity Phrasebook**:
  - Filter across all active penpals, search past letters (with **Moment** roleplay badges) and saved phrases by script, reading, or meaning, cycle familiarity gently on tap, or jump straight into **Practice aloud**.
- **Settings, Native Language & Optional Per-Dialect Cloud Sync**:
  - Choose from **9 Native / Explanation Languages** (`English`, `繁體中文`, `简体中文`, `日本語`, `Français`, `한국어`, `Español`, `Deutsch`, `廣東話`), manage per-dialect comfort levels, run a **1-Minute Voice Level Check-In**, toggle reading/voice/Echo-First/Lens aids, inspect the **About Penpal · AI-Generated Project** card, and discover the discreet **Back-Alley Bonus** Easter egg.
  - 100% local-first via `AsyncStorage`, with optional **Firebase Authentication (Google Sign-In)** and **per-dialect Cloud Firestore sync** (`users/{uid}/dialects/{code}/...`) so swapping dialects never loses progress while keeping your Gemini API key strictly local on-device.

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

> **Tip for testing without an API key yet:** Tap **Load sample chat** on the Talk screen (or in Settings), open **Samples** in Camera Lens, or try **Flashcards**, **Preview mouth-feel coaching**, **1-Min Voice Check-In**, and **Moments** in Practice to explore all 13 penpals immediately offline.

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
| `EXPO_PUBLIC_GEMINI_API_KEY` | Gemini API (BYOK) | Optional *(can also be entered in Settings)* | Pre-populates your Gemini API key for Talk voice/text turns, organic recasts, Fluency/Vibe Meter, Concept & Idiom Notes, mouth-feel speech coaching, Level Check-In, Camera Lens translation, and Gemini TTS voice replies. Stays local on-device and is never uploaded to Firestore. |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase SDK | Optional *(needed for Cloud Sync)* | Shared Firebase project API key (used as fallback when per-platform keys below aren't set). |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase SDK | Optional *(defaults to `<projectId>.firebaseapp.com`)* | Firebase Auth domain used during Web Google Sign-In OAuth redirects. |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Firebase SDK | Optional *(needed for Cloud Sync)* | Firebase project ID targeting your Auth and per-dialect Cloud Firestore database. |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase SDK | Optional | Firebase storage bucket from your Firebase project configuration. |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase SDK | Optional | Firebase messaging sender ID (project number). |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Firebase SDK | Optional *(needed for Cloud Sync)* | Shared Firebase App ID fallback (can be left blank when using per-platform App IDs below). |
| `EXPO_PUBLIC_FIREBASE_{WEB,ANDROID,IOS}_API_KEY` | Firebase Per-Platform | Optional | Platform-specific Firebase API key overrides (useful when restricting API keys per platform in Google Cloud Console). |
| `EXPO_PUBLIC_FIREBASE_{WEB,ANDROID,IOS}_APP_ID` | Firebase Per-Platform | Optional | Platform-specific Firebase App IDs (`1:...:web:...`, `1:...:android:...`, `1:...:ios:...`) from each registered app in Firebase Console. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google OAuth | Optional *(required for Android/iOS native Google Sign-In)* | Firebase's auto-created Web OAuth Client ID (required by `@react-native-google-signin/google-signin` on Android/iOS so Google issues an ID token for Firebase Auth). |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google OAuth | Optional *(iOS Google Sign-In)* | Google OAuth iOS Client ID for native iOS Google Sign-In. |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Google OAuth | Optional *(Android / Expo Go fallback)* | Google OAuth Android Client ID (linked to package `com.penpal.app` + signing keystore SHA-1). |

### Setting Up Firebase Google Sign-In & Per-Dialect Cloud Sync (Optional)

Penpal works 100% offline/locally out of the box. To retain your letters, phrasebook familiarity, flashcard progress, and per-dialect comfort levels across devices with your Google account:

1. **Create a Firebase project & register your apps** in the [Firebase Console](https://console.firebase.google.com/):
   - For **Android**, register an Android app with package name `com.penpal.app` and add your signing keystore's **SHA-1** fingerprint (`keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android`).
   - For **Web** or **iOS**, register a Web app and/or iOS app (`com.penpal.app`) in the same Firebase project.
2. **Enable Google Authentication**: go to **Build → Authentication → Sign-in method → Google**, toggle it **On**, and copy the **Web client ID** (from the Web SDK configuration dropdown) into `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
3. **Create the Cloud Firestore database** *(required — otherwise sync fails with `"Failed to get document because the client is offline"`)*:
   - Go to **Build → Firestore Database** and click **Create database**.
   - Choose **Standard edition**, keep the default database ID **`(default)`**, select a region near you, and start in **Production mode**.
   - Open the **Rules** tab, paste the rules from [firestore.rules](firestore.rules) (or the concise equivalent below), and click **Publish**:

   ```firestore
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```

4. **Fill in `.env`**: paste your shared project values (`EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`), per-platform API keys & App IDs (`EXPO_PUBLIC_FIREBASE_{ANDROID,WEB,IOS}_{API_KEY,APP_ID}`), and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
5. **Sign in**: open **Settings → Account & Cloud Sync** and tap **Continue with Google**. On standalone Android APKs, Penpal uses the native Google Play Services account sheet (`@react-native-google-signin/google-signin`) and Firestore long-polling automatically. Your Gemini API key is intentionally kept local on each device and never uploaded to Firestore.

### Building a Standalone Android APK

All APK build commands automatically read your gitignored `.env` file via `scripts/build-apk.sh` and depend on upstream **[`mcj`](https://github.com/frgorp/mcj)** (auto-checked out into gitignored `.mcj/` on first build; requires `cmake`, `g++`/`clang++`, `zlib1g-dev`, and Android SDK `build-tools`):

- **Fast zero-Gradle APK packaging (`make apk`):** Bundles JS/TS via Expo Metro (`expo export:embed`) + Hermes (`hermesc -O`) and uses **`mcj repack`** to inject `assets/index.android.bundle`, stamp monotonic `versionCode`/`versionName` into binary `AndroidManifest.xml`, 16 KiB page-align (`zipalign -P 16 4`), and sign via `mcj`'s native AOT `apksigner` — skipping Gradle completely on JS/TS/`.env` edits.
- **Native shell fallback (`make apk-clean` / native dep changes):** Expo CNG + Gradle runs automatically only when `app.json`, `package.json` native dependencies, or `assets/` file lists change (or on a fresh machine without `.mcj-apk-cache/`).

```bash
# 1. Create your single gitignored .env (if not already created) and fill in your keys
make env-init

# 2. Verify Node, mcj, Android SDK, app.json, and redacted .env detection
make apk-check

# 3. Build a standalone, sideloadable release APK (./penpal.apk) via Expo/Hermes + mcj repack
make apk
# Optional: filter to arm64-v8a only (~45 MB vs ~129 MB universal)
make apk ABI=arm64-v8a

# Optional: build a debug APK that connects to Metro (./penpal.apk)
make apk-debug

# Optional: clean-regenerate native shell via Expo CNG + Gradle and rebuild release APK
make apk-clean

# Optional: build an internal sideloadable APK in the cloud via Expo EAS (no local Android SDK needed)
npx eas-cli@latest env:push --path .env   # Sync your gitignored .env values to EAS once
make apk-eas
```

### Private APK Distribution (Firebase App Distribution)

To share `penpal.apk` privately with invited testers (not publicly listed or search-indexed), Penpal includes `make distribute` powered by [Firebase App Distribution](https://firebase.google.com/docs/app-distribution) (free on the Spark plan):

```bash
# 1. One-time setup:
#    - In Firebase Console -> Release & Monitor -> App Distribution, click "Get started"
#    - Log in to the Firebase CLI once (or install globally: npm install -g firebase-tools)
npx firebase-tools login

# 2. Verify App ID (auto-reuses EXPO_PUBLIC_FIREBASE_ANDROID_APP_ID from .env), CLI, and APK
make distribute-check

# 3. Bump version, build & upload a fresh release APK, AND deploy Web/PWA (Firebase Hosting + rules)
make distribute

# Optional: build & upload Android APK only (skipping Web deploy)
make distribute-apk

# Optional: notify specific Firebase tester group(s) or tester email(s) and add custom notes
make distribute GROUPS=friends NOTES="Updated portraits and settings sync"
make distribute TESTERS="alice@example.com,bob@example.com"

# Optional: upload an already-built ./penpal.apk without rebuilding
make distribute-only
```

Every `make apk` / `make distribute` automatically increments Android `versionCode` (using `max(git commit count, previous local build + 1)`, persisted in gitignored `.penpal-version-code`) and stamps `versionName` as `<major>.<minor>.<versionCode>` (e.g. `1.0.41`) from `app.json` without dirtying git. You can override explicitly with `VERSION_NAME=1.2.0 VERSION_CODE=100 make apk`.

You can also save default `FIREBASE_APP_DISTRIBUTION_GROUPS` / `FIREBASE_APP_DISTRIBUTION_TESTERS` in your gitignored `.env` — because those variables don't start with `EXPO_PUBLIC_`, Expo never bundles them into the APK.

### Deploying Web & iOS Safari PWA (Firebase Hosting)

Penpal ships a Firebase-only Web & iOS Safari Home-Screen PWA deployment workflow (`make web-check`, `make web-build`, `make web-deploy`) that **never** bakes your local `EXPO_PUBLIC_GEMINI_API_KEY` into the public JavaScript bundle:

```bash
# 1. Verify Node, firebase.json, firestore.rules, project ID, and CLI readiness
make web-check

# 2. Build a zero-key static Web/PWA bundle to ./dist with automatic secret leak scan
make web-build

# 3. Build & deploy Firebase Hosting + firestore.rules (prints your https://<project>.web.app URL)
make web-deploy
```

One-time Firebase Console setup for allowlisted Web testers:
1. Create a Firestore document at `config/sharedKey` with string field `geminiApiKey`.
2. Add an empty document at `allowedTesters/<lowercase-email>` for each invited tester.
3. Confirm `<project>.web.app` is listed under **Authentication → Settings → Authorized domains**.

Signed-in allowlisted testers receive the shared key cleanly in a 7-day `SameSite=Strict` browser cookie (cleared automatically on sign-out), while non-allowlisted users can still enter their own BYOK key in Settings.

## Development & Verification

```bash
npm run typecheck
npm test
```

## Project Structure

### Screens (`src/app/`)
- `src/app/_layout.tsx` — Mobile-first 5-tab navigator (**Talk**, **Practice**, **Lens**, **Journal**, **Settings**) with dark-mode high-contrast penpal accents
- `src/app/index.tsx` — Talk screen with `PenpalDropdown`, `LevelCheckModal`, 2-step `Echo 1st` mode, voice/text flow (`fluency`, `expressionNotes`, `nativeLanguage`), Moment banner, Lens handoff, Takeaways modal, and 2-level hints
- `src/app/practice.tsx` — Practice Studio screen (**Echo**, **Cards**, **Moments**, **Recall**, **Listen**)
- `src/app/camera.tsx` — Camera Lens screen (live instant translation, photo capture/library picker, interactive word overlays, 26 offline sample signs)
- `src/app/journal.tsx` — Searchable saved penpal letters and familiarity-tracked personal phrasebook across all dialects
- `src/app/settings.tsx` — Account & Cloud Sync, Gemini API key & models, Native/Explanation Language picker, active penpal level + 1-min Level Check-In + Swap Dialects manager, reading/voice/Echo-First/Lens toggles, AI-generated project disclosure, and hidden Back-Alley Bonus (`zh-LM`) Easter egg

### Modular Language Registry (`src/languages/`)
- `src/languages/types.ts` — Plug-and-play `LanguagePack`, `PenpalProfile`, `CameraSampleSign`, and `ClarificationTemplates` contracts
- `src/languages/nativeLanguages.ts` — 9 selectable user `NativeLanguageCode` definitions
- `src/languages/helpers.ts` — Shared pure-TS language pack helpers
- `src/languages/registry.ts` — Central `LANGUAGE_PACKS` registry (`ALL_LANGUAGES`, `CORE_LANGUAGES`, `BONUS_LANGUAGES`, `getVisibleLanguages`, `getRubyLabel`, `getPenpalAccent`)
- `src/languages/packs/{ja,fr,zh-TW,zh-HEN,yue,ko,es,de,en-US,en-GB,en-CAJ,zh-CL,zh-LM}.ts` — 13 self-contained pure-TS language & dialect packs

### UI Components (`src/components/`)
- `src/components/PenpalAvatar.tsx` — Circular Ghibli-inspired penpal character portrait (`expo-image` + accent ring + monogram fallback)
- `src/components/PenpalDropdown.tsx` — Compact 390px-safe family-grouped penpal selector & **Swap Dialects** manager
- `src/components/LevelCheckModal.tsx` — 3-step 1-minute organic voice level check-in modal with Gemini & offline pace recommendation
- `src/components/FlashcardsStudio.tsx` — Flip-card Vocab & Phrases deck + spoken **Conjugation Muscle** deck (`fr`, `es`, `de`)
- `src/components/FuriganaText.tsx` — Interactive word-tap + Japanese Furigana, Chinese Pinyin, and Cantonese Jyutping (`粵拼`) ruby renderer
- `src/components/TurnCard.tsx` — User transcript, 4-step Fluency/Vibe Meter, bridge pills, gentle recast, voice-only mouth-feel cue, and penpal replies with collapsible Concept/Idiom/Dialect/Slang/Accent Notes
- `src/components/PushToTalkDock.tsx` — Dual push-to-talk / tap-to-talk microphone dock (`expo-audio` + `expo-haptics`) with hints toggle
- `src/components/ReplySparksDrawer.tsx` — Collapsed 2-level progressive hint drawer (target-language clarification + spoken-inspiration reply ideas)
- `src/components/MomentBanner.tsx` — Collapsible Everyday Moment scenario header and tap-to-hear Pocket Phrases in Talk
- `src/components/LetterTakeawaysModal.tsx` — Modal collecting bridged words, natural recasts, and memorable phrases from a conversation
- `src/components/EchoStudio.tsx` — Echo & Shadow voice practice with side-by-side playback and mouth-feel coaching (`PracticeCoachingCard`)
- `src/components/MomentsGrid.tsx` — Everyday Moments roleplay cards across all 13 penpals
- `src/components/RecallDeck.tsx` — Gentle Recall (*Say It Your Way*) deck with spoken evaluation and soft familiarity pills
- `src/components/ListenCatchCard.tsx` — Ear-first Listen & Catch comprehension cards
- `src/components/CameraWordOverlay.tsx` — Live translation pills and frozen captured/sample tap-to-select word overlays
- `src/components/WordInspectorCard.tsx` — Tapped word inspector with Furigana/Pinyin/Jyutping, audio, save to phrasebook, and *"Ask [Penpal]"* handoff
- `src/components/SampleSignCanvas.tsx` — Offline tactile sign/menu canvas aligned to `0..1000` word boxes

### Core Engine, Assets, Context & Tests
- `src/types/penpal.ts` — Shared TypeScript types across Talk, Practice, Camera Lens, Journal, and Per-Dialect Sync
- `src/constants/penpals.ts`, `src/constants/practiceData.ts`, & `src/constants/cameraSamples.ts` — Registry-derived penpals, 52 Moments, flashcards, conjugation decks, and 26 offline sample signs
- `src/constants/penpalAvatars.ts` & `assets/images/penpals/*.jpg` — Static image map & bundled Ghibli-style default + optional dynamic expression portraits (`listening`, `talking`, `confused`, `surprised`)
- `src/constants/theme.ts` — Warm stationery design tokens (light & dark themes)
- `src/context/AuthContext.tsx` & `src/context/PenpalContext.tsx` — Firebase Google Sign-In, local persistence, dialect swapping, cross-tab handoffs, and per-dialect cloud sync
- `src/services/gemini.ts`, `src/services/penpalPrompt.ts`, `src/services/geminiPractice.ts`, `src/services/practicePrompt.ts`, & `src/services/cameraTranslation.ts` — Multimodal Talk, Practice, Level Check-In, TTS, and Camera Lens Vision clients & pure-TS prompt engines
- `src/services/audioFiles.ts`, `src/services/speech.ts`, `src/services/storage.ts`, `src/services/firebase.ts`, `src/services/firebaseSync.ts`, & `firestore.rules` — Local audio, unified playback, `AsyncStorage`, and per-dialect Cloud Firestore sync
- `src/utils/audioWav.ts`, `src/utils/avatarExpression.ts`, `src/utils/voiceSelection.ts`, `src/utils/cameraGeometry.ts`, & `src/utils/syncMerge.ts` — Pure-TS base64/WAV wrapping, optional expression fallback & live mood inference, gender-matched Gemini TTS & device voice selection, `0..1000` box projection & hit-testing, and non-regressing cloud merge utilities
- `tests/ts-loader.mjs`, `tests/penpal.test.ts`, `tests/camera.test.ts`, `tests/practice.test.ts`, & `tests/pack-*.test.ts` — Node 24 TypeScript test loader and unit test suites (94 tests)

## AI-Generated Project & Runtime AI Disclosure

This project — including its source code, architecture, UI design, character portraits, and offline sample language content — is **AI-generated**, guided by human product direction and review (**Google Antigravity** / **Gemini**).

At runtime, Penpal uses the **Google Gemini API** for multimodal audio transcription, organic language recasts, fluency/vibe reflections, cultural/idiom notes, mouth-feel speech coaching, level check-ins, conversational replies, Camera Lens vision sign translation, and text-to-speech synthesis. Because both the project and its live conversational feedback are AI-generated, translations, readings, and dialect expressions may occasionally be imperfect — always verify critical translations independently.
