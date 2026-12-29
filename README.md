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
- **Saved Journal & Phrasebook**: Every conversation ("letter") and bookmarked phrase is saved locally so you can revisit, replay, and continue anytime.
- **Comfort levels per language**: Switch independently between *Seedling (toddler-simple)*, *Growing (everyday casual)*, and *Conversational (close friend)* for Japanese, French, Traditional Chinese, and Henan dialect.

## Getting Started

### Prerequisites

- Node.js 22+ or 24 LTS
- A [Google AI Studio Gemini API key](https://aistudio.google.com/apikey)

### Install & Run

```bash
npm install
```

Optionally configure your Gemini API key via `.env` (or paste it directly inside the app's **Settings** tab):

```bash
cp .env.example .env
# Set EXPO_PUBLIC_GEMINI_API_KEY=your_key_here
```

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
- `src/utils/audioWav.ts` — Cross-platform base64 & PCM-to-WAV audio utilities
- `tests/penpal.test.ts` — Unit tests for WAV wrapping, base64, Furigana/Pinyin normalization, and Gemini parsing

## AI Assistance

This repository was scaffolded, designed, and implemented with AI coding assistance (**Google Antigravity** / **Gemini**) guided by human product direction and review. At runtime, the app also uses the **Google Gemini API** for multimodal audio transcription, organic language recasts, conversational replies, and text-to-speech synthesis.
