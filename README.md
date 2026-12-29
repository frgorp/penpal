# Penpal

An organic, mobile-first voice language-learning app for **Japanese (日本語)** and **French (Français)** built with **Expo (React Native + TypeScript)** and the **Gemini API**.

Instead of grammar drills or textbooks, Penpal lets you learn the way a child does: speak freely into your microphone to a penpal (**Haru** in Kyoto or **Camille** in Lyon), see what you actually said written down right away, hear natural gentle recasts without red marks, and keep a living journal of your conversations and phrases.

## Features

- **Push-to-talk & tap-to-talk voice chat** (`expo-audio`): Hold to talk or tap to record freely, with replay of your own voice.
- **Faithful transcription + Japanese Furigana**: Gemini listens to your audio and writes down what you actually said — with stacked hiragana Furigana above Japanese kanji.
- **Tap any word to hear it** (`expo-speech`): Tap individual Japanese or French words in any bubble, recast, or saved phrase to hear them spoken immediately.
- **Gentle natural recasts & mixed-language tolerance**: Slip into English whenever you get stuck. Your penpal writes down what you said, shows tiny English → Japanese/French bridge pills, offers a warm *"Naturally:"* phrasing only when helpful, and weaves the word organically into their reply.
- **Natural voice replies**: Uses Gemini TTS (`gemini-2.5-flash-preview-tts`) wrapped as playable WAV audio with both normal and `0.75×` slow playback, automatically falling back to device speech if unavailable.
- **Saved Journal & Phrasebook**: Every conversation ("letter") and bookmarked phrase is saved locally so you can revisit, replay, and continue anytime.
- **Comfort levels per language**: Switch independently between *Seedling (toddler-simple)*, *Growing (everyday casual)*, and *Conversational (close friend)* for Japanese and French.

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

> **Tip for testing without an API key yet:** Tap **Load sample chat** on the Talk screen (or in Settings) to preview Japanese Furigana, French word-tap pronunciation, mixed-language bridges, gentle recasts, and the Journal immediately.

## Development & Verification

```bash
npm run typecheck
npm test
```

## Project Structure

- `src/app/_layout.tsx` — Mobile-first bottom tabs (**Talk**, **Journal**, **Settings**)
- `src/app/index.tsx` — Voice conversation screen with penpal switcher & push-to-talk flow
- `src/app/journal.tsx` — Saved penpal letters and personal phrasebook
- `src/app/settings.tsx` — Gemini API key, model settings, comfort levels, and reading aids
- `src/components/FuriganaText.tsx` — Interactive word-tap and Japanese Furigana ruby renderer
- `src/components/TurnCard.tsx` — User transcript, recast, bridge pills, and penpal reply cards
- `src/components/PushToTalkDock.tsx` — Microphone recording dock (`expo-audio` + `expo-haptics`)
- `src/services/gemini.ts` — Gemini multimodal audio transcription/chat + TTS REST client
- `src/services/penpalPrompt.ts` — Organic penpal system instructions, JSON schema, and response parser
- `src/utils/audioWav.ts` — Cross-platform base64 & PCM-to-WAV audio utilities
- `tests/penpal.test.ts` — Unit tests for WAV wrapping, base64, Furigana normalization, and Gemini parsing
