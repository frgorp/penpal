# AGENTS.md — Penpal Project Guide

This document defines the product philosophy, architecture, and non-negotiable design decisions for **Penpal** so humans and LLMs can iterate on the codebase safely without accidentally breaking core design choices.

> **Living Document Rule (Mandatory):** Treat `AGENTS.md` as a living source of truth. Whenever you make or change a product decision, UX invariant, architecture pattern, Expo module/permission, or key file, you **MUST** update `AGENTS.md` in the same change or milestone before finishing. Never edit inside the `<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->` markers at the bottom.

---

## 1. Product Philosophy (Do Not Compromise)

Penpal is an **organic, mobile-first voice language-learning app** designed to help users acquire languages **the way a child does** — by talking freely to a friendly penpal, seeing what they actually said written down, and absorbing natural phrasing through conversation.

### Core UX Principles
- **Conversation first, never a textbook or quiz:** Do **not** add red X marks, grammar scores, streaks/XP gamification, multiple-choice drills, or grammar lectures ("wrong particle", "conjugation error", etc.).
- **Write down what the user actually said:** Always preserve the user's real spoken utterance in `heardText` — including English words when they code-switch mid-sentence. Never silently erase their effort.
- **Gentle natural recasts only when helpful:** The sage *"Naturally:"* box (`recast`) appears **only** when the learner mixed in English, stumbled, or phrased something awkwardly. If what they said already sounds natural, `recast` must be `null`/omitted.
- **Normalize mixed-language speaking:** When a learner slips in an English word because they got stuck, highlight it warmly with compact bridge pills (`mixedLanguageBridges`, e.g. `night market → 夜市`) and weave the target-language word naturally into the penpal's reply.
- **Comprehension before translation in your native language:** Meanings (`meaning`) on penpal replies are hidden by default behind a subtle *"Peek meaning"* toggle (user-configurable in Settings), and the entire app UI (all 5 tabs, Talk, Practice modes, Camera Lens & Word Inspector, Journal, Settings, modals, voice feedback, Reply Sparks, speech status notices, and FuriganaText — 537+ leaf keys with 100% key and `{placeholder}` parity, localized `ui.languageNames` for all 16 dialects, and `ui.languageFamilies` for all 7 families) plus all translations, gentle recasts, mouth-feel cues, concept/idiom notes, and level check-ins honor the user's chosen **Native / Explanation Language** (`settings.nativeLanguage`, 9 dedicated UI locales in `src/i18n/translations.ts`: `en`, `zh-TW`, `zh-CN`, Traditional Hong Kong Cantonese `yue`, `ja` with `アクセント`, batchim-safe `ko`, `fr`, `es`, `de`).
- **Every word is hearable, mixed-script `parts`, offline glosses & optional Echo-First Talk mode:** All target-language segments in messages, recasts, concept notes, flashcards, and saved phrases are individually tappable to hear pronounced aloud and inspect (`FuriganaText` supports `TextSegment.parts` so mixed kanji+okurigana verbs render as one tappable word with ruby only above kanji, preserves explicit non-CJK phonetic readings, attaches trailing punctuation via `wordTokenSegments`, and checks `lookupWordLocally()` synchronously offline or in `quotaSaverMode` — surfacing `grammarTag` for European nouns/verbs and `pronunciationNote` with zero error toasts). Full penpal replies support normal (`1.0×`) and slow (`0.75×`) playback (plus `Loop 2×` and Pronunciation vs. Natural A→B compare in `VoiceFeedbackCard`). An optional **Echo Before Reply** (`Echo 1st`) preference (`settings.echoBeforeReply`, default `false`) enables a 2-step flow in Talk where learners shadow the penpal's sentence aloud (preserving full `soundSpotlights` and honest retry guidance) before recording their own reply.
- **Learner-produced replies first with 2-level collapsed hints:** Hint responses (`ReplySparksDrawer`, cache-keyed by `conversationId`, `language`, `level`, and latest penpal message) stay collapsed by default behind the dock lightbulb button so learners try speaking on their own first. **Level 1** (*"Ask in \<Language\>"*) encourages staying in-language by asking for clarification/meaning (`"What does X mean?"`, repeat, slower — dynamically populated with tappable word chips filtering ES/DE/KO/EN/FR/JA/CJK stopwords). **Level 2** (*"Still stuck? Show reply ideas"*) stays behind a second progressive toggle (auto-collapsing when the drawer closes or the conversation advances) for spoken inspiration only — **never** one-tap auto-send.
- **Dialect-preserving 5-level ceilings, intra-lingual coaching, Fluency / Vibe Meter & Universal Concept Notes:** Penpal supports 5 comfort levels (`first_words`, `seedling`, `growing`, `conversational`, `local`) that separate **syntactic simplicity** from **dialect identity** at Levels 1–2 (honoring `dialectStarterMarkers` and allowing 0–1 `expressionNotes` instead of flattening dialects into generic speech). Intra-lingual pairs (`isIntraLingualCoaching`: `en`→`en-*` and Chinese→Chinese dialects) switch to Standard→Dialect bridges, enforce a **synonym-equivalence rule** (`pharmacy` ≡ `chemist`), suppress `grammarTip` on pure dialect/register upgrades, and reframe English accent levels around dialect thickness rather than beginner vocabulary ceilings. Every user turn may carry a warm, persona-aware `fluency` reflection (`1=Finding words`, `2=Textbook/Formal`, `3=Conversational`, `4=Like a local` with an optional non-duplicate local-flavor `upgradeSuggestion` — never numeric scores or red X marks), and penpal replies surface collapsible `expressionNotes` (`idiom`, `concept`, `dialect`, `slang`, `accent`) written in `settings.nativeLanguage`.
- **Gentle articulation, anti-leak Accent Guide & blind audio-first speech coaching:** Using Gemini's native multimodal audio understanding (with a mandatory phoneme-existence check so cues never coach a letter/sound absent from `targetWord`), offer warm, concrete physical mouth/tongue/lip/breath/tone cues in Practice (`EchoStudio` & `RecallDeck` via a **2-stage blind audio-first** pipeline) and optionally collapsed on Talk voice turns (`pronunciationCue`, governed by `settings.showPronunciationTips`) — strictly **voice-only** (never on typed text turns), never fabricated when audio already sounded natural, and never using numeric scores, red X marks, or IPA lectures. Talk's learner-facing Accent Guide MUST read via `getUserAccentGuide(pack)` (`src/languages/registry.ts`) so internal LLM prompt directives in `mouthFeelGuidance` never leak into the UI.
- **Real-world discovery via Camera Lens:** Onboard camera live instant text translation plus photo capture (and library picker) mode to freeze an image and effortlessly tap any specific word for Furigana/Pinyin, audio (`1.0×` / `0.75×`), phrasebook saving (`source: 'camera'`), and *"Ask [Penpal]"* Talk handoff (`pendingTalkPrompt`).
- **Scalable Dropdown Dialect Picker, Organic Practice Studio & 1-Minute 5-Tier Level Check-In:** A compact family-grouped **Penpal Dropdown & Swap Dialects Manager** (`PenpalDropdown`) scales cleanly to 16+ languages at 390px without deleting hidden dialects' local or cloud history. Practice Studio offers five calm, zero-gamification modes with adaptive `level` + `weakSoundHints` prioritization (`Focusing on:` header pill) — **Echo & Shadow** (side-by-side own voice vs native + mouth-feel coaching), **Vocab Flashcards, Accent & Flow Drills & Spoken Conjugation Muscle** (`cards` mode with per-pack `VocabFlashcard`s, 6 phonology-focused `AccentDrillCard`s per pack across all 16 dialects, expanded spoken `ConjugationCard` patterns for `fr`/`es`/`de` × 16 and `ja`/`ko` × 12, inline **Speak & Check** voice coaching with A→B playback compare on both Accent & Flow and Conjugation Muscle, and non-regressing `cardFamiliarity`), **Everyday Moments** roleplays (4 per penpal, launching directly into Talk with a collapsible `MomentBanner` & Pocket Phrases), **Gentle Recall** (*Say It Your Way* with soft familiarity `new` → `warming_up` → `natural`), and ear-first **Listen & Catch** — complemented by **Letter Takeaways** (`LetterTakeawaysModal`) in Talk, a **1-Minute Organic 5-Tier Voice Level Check-In** (`LevelCheckModal` + 5 escalating `levelCheckPrompts` covering `first_words`..`local` + Gemini/offline `LevelCheckAssessment`), and a transparent in-app **About Penpal · AI-Generated Project** disclosure in Settings.

---

## 2. Supported Languages & Personas (Modular `LanguagePack` Registry)

Languages and dialects are powered by a **plug-and-play modular `LanguagePack` Registry** in `src/languages/` (`src/languages/types.ts`, `src/languages/registry.ts`, and one self-contained file per pack under `src/languages/packs/`). `src/constants/{penpals,cameraSamples,practiceData}.ts`, Gemini prompts, TTS dialect cues, `FuriganaText`, and `PenpalContext` all derive dynamically from `LANGUAGE_PACKS` — zero duplicated per-language switch tables.

`CORE_LANGUAGES` (`ja`, `fr`, `zh-TW`, `zh-HEN`, `yue`, `ko`, `es`, `de`, `en-US`, `en-GB`, `en-CAJ`, `en-TX`, `zh-CL`) and hidden `BONUS_LANGUAGES` (`zh-LM`, `en-STR`, `en-MOB`) are filtered via `getVisibleLanguages(settings.unlockBonusLanguages, settings.enabledLanguages)` (16 packs total), and users can dynamically swap active dialects in/out via `toggleLanguageEnabled()` (always keeping at least 1 visible dialect active without deleting disabled dialects' local or cloud progress).

| Code | Language | Penpal | Gender | City | Locale | Gemini Voice | Light / Dark Accent | Reading Aid & Drills |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ja` | Japanese (`日本語`) | Haru (`ハル`) | `male` | Kyoto | `ja-JP` | `Puck` | `#C85A32` / `#E87A52` | Hiragana **Furigana** w/ mixed-script `parts` + **Conjugation Muscle (12)** + **Accent & Flow (6)** |
| `fr` | French (`Français`) | Camille | `female` | Lyon | `fr-FR` | `Aoede` | `#2E6185` / `#5C96C2` | Word-level tappable segments + **Conjugation Muscle (16)** + **Accent & Flow (6)** |
| `zh-TW` | Traditional Chinese (`繁體中文`) | An (`安安`) | `female` | Taipei | `zh-TW` | `Leda` | `#2F7A68` / `#4DB39B` | Tone-marked **Pinyin** (half-3rd & sandhi) + **Accent & Flow (6)** |
| `zh-HEN` | Henan Dialect (`河南话`) | Lei (`小磊`) | `male` | Luoyang | `zh-CN` | `Puck` | `#8C4266` / `#C9739D` | Tone-marked **Pinyin** (Luoyang 4-tone melody) + **Accent & Flow (6)** |
| `yue` | Cantonese (`粵語`) | Wing (`阿Wing`) | `male` | Hong Kong | `zh-HK` | `Schedar` | `#B4435C` / `#E6829A` | Tone-numbered **Jyutping (`粵拼`, 1–6)** + **Accent & Flow (6)** |
| `ko` | Korean (`한국어`) | Minji (`민지`) | `female` | Seoul | `ko-KR` | `Aoede` | `#3B7A8C` / `#6EC1D6` | Tappable Hangul w/ spoken-form `[가치]`/`[궁물]` cues + **Conjugation Muscle (12)** + **Accent & Flow (6)** |
| `es` | Spanish (`Español`) | Sofía | `female` | Mexico City | `es-MX` | `Leda` | `#B6721E` / `#E6A954` | Word-level segments + **Conjugation Muscle (16, `ustedes` + pro-drop)** + **Accent & Flow (6)** |
| `de` | German (`Deutsch`) | Lukas | `male` | Berlin | `de-DE` | `Orus` | `#4A6E52` / `#7EB88B` | Word-level segments + **Conjugation Muscle (16, Perfekt/separable/V2/cases)** + **Accent & Flow (6)** |
| `en-US` | English · US (`English · US`) | Maya | `female` | Brooklyn | `en-US` | `Kore` | `#385A8C` / `#73A1E0` | Selective US phonetic `reading` cues + **Accent & Flow (6)** |
| `en-GB` | English · UK (`English · UK`) | Oliver | `male` | London | `en-GB` | `Charon` | `#7E3B46` / `#D47D8B` | Selective UK phonetic `reading` cues + **Accent & Flow (6)** |
| `en-CAJ` | Cajun English (`Cajun English`) | Beau | `male` | Lafayette, LA | `en-US` | `Puck` | `#9E5A28` / `#E09863` | Selective Acadiana phonetic `reading` cues + **Accent & Flow (6)** |
| `en-TX` | Texan English (`Texan English`) | Wyatt | `male` | Austin, TX | `en-US` | `Puck` | `#B54F2D` / `#F08A64` | Selective Texan phonetic `reading` cues + **Accent & Flow (6)** |
| `zh-CL` | Imperial Chinese (`古風文言`) | Moqing (`墨卿`) | `male` | Chang’an | `zh-CN` | `Orus` | `#8E6A2E` / `#DFB76B` | Tone-marked **Pinyin (`拼音`)** + 13 flashcards + **Accent & Flow (6)** |
| `zh-LM` *(hidden bonus)* | Street Chinese (`流氓中文`) | Fei (`飞哥`) | `male` | Back-Alley BBQ | `zh-CN` | `Fenrir` | `#4E4A6E` / `#A69EE0` | Tone-marked **Pinyin** (northern erhua `-n` deletion) + **Accent & Flow (6)** |
| `en-STR` *(hidden bonus)* | Southside English (`Southside English`) | Trey | `male` | Southside LA | `en-US` | `Fenrir` | `#3F5E5A` / `#7EC4BA` | Selective SoCal phonetic `reading` cues + **Accent & Flow (6)** |
| `en-MOB` *(hidden bonus)* | Italian Mobster (`Italian Mobster`) | Sal | `male` | Little Italy, NY | `en-US` | `Charon` | `#5A434A` / `#D499AA` | Selective NY/NJ phonetic `reading` cues + **Accent & Flow (6)** |

### Language Invariants
- **`ja` unified `TextSegment.parts` & register awareness:** Mixed kanji+okurigana words (e.g. `空いてる`, `一休み`, `落ち着く`) must remain single tappable `TextSegment`s with full hiragana `reading` and `parts` splitting kanji from okurigana (never splitting lone `空` away from `いてる`). Haru honors polite `です/ます` alongside casual `タメ口`, provides 12 spoken `conjugationCards`, and coaches pitch accent (`高低アクセント`), mora timing (`っ`/`ー`), and vowel devoicing (`無声化`).
- **`ko` spoken-form Hangul `reading`s & Korean quotes:** Use authentic Korean single quotes (`'...'`, never Japanese `「」`), attach toggleable bracketed spoken-form Hangul `reading` cues only where Seoul pronunciation shifts away from spelling (`같이 → [가치]`, `국물 → [궁물]`, `좋네요 → [존네요]`, `떡볶이 → [떡뽀끼]`), provide 12 spoken `conjugationCards`, and respect `해요체` (Levels 1–3) + close-friend `반말` (Levels 4–5).
- **European spoken conjugation & regional authenticity (`fr`, `es`, `de`):** Each ships 16 spoken `conjugationCards` + 6 `accentCards` + definite articles on noun flashcards (`le bouchon`, `la traboule`, `la praline rose`, `el provecho`, `la sobremesa`, `der Feierabend`). `fr` uses natural spoken `On prend` (not `Nous prenons`) and Lyon flavor; `es` includes Latin American `ustedes` in every `miniPattern` + natural pro-drop; `de` covers Perfekt, Präteritum, separable verbs, V2 inversion, and Akkusativ/Dativ.
- **`zh-TW` must strictly use Traditional Chinese (繁體中文)** as used in Taiwan — **never Simplified Chinese** in prompts, sample data, or UI copy — with accurate half-3rd tone low dip (`請問 qǐngwèn`), 3+3 sandhi, and `一`/`不` sandhi cues.
- **`zh-HEN` must use authentic Luoyang / Zhongyuan Henan dialect (河南话 / 中原官话)** expressions (`中`, `俺`, `弄啥嘞` → `nèng shá lei` never `nòng`, `得劲`, `喷空` never Dongbei `唠嗑`, `今个`, `可美`) with accurate Luoyang 4-tone shift guidance (`T1 [24]` low-rising, `T2 [42/31]` falling, `T3 [55/53]` high-level, `T4 [412/312]` low-dipping).
- **`zh-CL` (Imperial Chinese · 古風文言)** must remain 100% Traditional Chinese with zero modern Mandarin or anachronistic leaks (zero `咱`, `什麼`, or `烏龍茶`/oolong — uses Tang `烹茶`/`團茶`), accurate classical polyphones & sandhi (`不亦樂乎` → `bú yì lè hū`, `塞翁失馬` → `sài`, `曲徑通幽` → `qū`), and 13 flashcards (7 idioms + 6 spoken survival phrases).
- **`yue` (Cantonese · 粵語) must strictly use Traditional Chinese + authentic colloquial Hong Kong Cantonese characters** (`係`, `唔`, `佢`, `喺`, `啲`, `嘅`, `冇`, `咗`, `溝啲英文`, `脆卜卜` → `ceoi3 buk1 buk1`, `食咗飯未`, `飲茶`, `唔該`, `多謝`, `好正`, `乜嘢`, `點解`, `凍檸茶`, `菠蘿油`, `茶餐廳`, `走甜`, `犀利`) — **never Simplified Chinese** anywhere — with accurate LSHK tone-numbered **Jyutping (1–6, label `粵拼`)** on every CJK segment, driven by its Hong Kong Cantonese six-tone `ttsDialectCue` (`zh-HK`, Gemini voice `Schedar`).
- **Hidden bonus packs (`zh-LM`, `en-STR`, `en-MOB`)** stay hidden by default (`settings.unlockBonusLanguages: false`) until unlocked via the discreet **Settings** footer Easter egg. `zh-LM` (Fei · `飞哥`) stays grounded in northern Beijing/hutong street banter (`慢点儿唠行不？`, zero Henan `中不`, coaching final `-n`/`-i` deletion on `儿化音`), `en-STR` (Trey) stays grounded in contemporary LA/SoCal cadence, and `en-MOB` (Sal) uses authentic NY/NJ phrasing (`Sunday Gravy`, `Oh marone`, never `"Sunday Gravy Sauce"` or `"Oh madonne"`). All bonus packs remain 100% PG-safe and hide cleanly without deleting saved letters or phrases.
- **Selective English phonetic `reading` overlays (all 6 `en-*` packs):** `en-US`, `en-GB`, `en-CAJ`, `en-TX`, `en-STR`, and `en-MOB` carry selective phonetic/prosodic `reading` annotations on signature accent words (preserved by `normalizeSegments()` and toggleable via Reading Aids) alongside 6 `accentCards` each (`en-US` & `en-STR` also ship `>= 4` bespoke offline echo demos).
- **Dark-mode readable accents:** Every `LanguagePack` profile must provide a high-contrast `accentDark` alongside light `accent` (accessed via `getPenpalAccent(code, isDark)`).
- **Native / Explanation Language (`settings.nativeLanguage`):** Configurable across 9 native languages in `src/languages/nativeLanguages.ts` (`en`, `zh-TW`, `zh-CN`, `ja`, `fr`, `ko`, `es`, `de`, `yue`, default `'en'`), propagated through Talk, Practice, Camera Lens, and Level Check-In prompts.
- Each language has an independent 5-tier comfort level (`first_words`, `seedling`, `growing`, `conversational`, `local`) in `settings.levels[language]` plus optional `settings.levelCheckedAt[language]` and `settings.levelUpdatedAt[language]` timestamps.
- Every `LanguagePack` ships complete offline data (`userAccentGuide`, `dialectStarterMarkers`, `sampleConversation` with `fluency` & `expressionNotes`, `samplePhrase`, 4 `everydayMoments`, 5 `curatedEchoItems`, 4 `offlineReplySparks`, 2 `cameraSampleSigns`, 5 escalating `levelCheckPrompts` covering `first_words`..`local`, 7–13 `flashcards`, 6 `accentCards`, optional `conjugationCards`, and `offlineEchoDemoCoach`) so users can preview the full UI without an API key.

### Checklist for Adding a New Language (1-Pack-File Architecture)
Adding a new language, dialect, or regional accent takes only 4 focused steps:
1. **`src/types/penpal.ts`:** Add the new code to `LanguageCode` and penpal ID to `PenpalId` (and extend `LanguageFamily` / `RubySystem` only if introducing a brand-new family or ruby script).
2. **`src/languages/packs/<code>.ts`:** Create one self-contained `LanguagePack` file containing the persona profile (`accent` + `accentDark`), `rubySystem`/`rubyLabel`, `ttsDialectCue`, prompt guidance (`personaPrompt`, `shortPersonaPrompt`, `segmentationRules`, `mouthFeelGuidance`, `userAccentGuide`, `dialectStarterMarkers`, `fluencyVibeGuidance`, `expressionNoteGuidance`, `cameraPromptNote`), `clarificationTemplates`, offline sample conversation & phrase, 4 Everyday Moments, 5 curated Echo items, 4 offline reply sparks, 2 Camera Lens sample signs, 5 escalating Level Check prompts (`first_words`..`local`), 7+ Vocab Flashcards, 6 Accent & Flow `accentCards`, optional `conjugationCards`, and `offlineEchoDemoCoach`.
3. **`src/languages/registry.ts`:** Register the pack in `LANGUAGE_PACKS`. Everything else — `PENPALS`, `DEFAULT_SETTINGS`, `FuriganaText`, `PenpalContext`, Gemini Talk/Practice/Lens/TTS prompts, and per-dialect Firestore sync (`users/{uid}/dialects/<code>/...`) — derives dynamically with **zero** edits required.
4. **Tests:** Verify/add assertions in `tests/penpal.test.ts`, `tests/camera.test.ts`, `tests/practice.test.ts`, and `tests/m2-dialect-packs.test.ts`, then run `npm run typecheck && npm test`.

---

## 3. Architecture & Technical Decisions

### Framework & Navigation
- **Expo SDK 58 + React Native + TypeScript (`strict: true`)** with **Expo Router** (`src/app/`).
- **Cross-platform mobile-first:** Must work cleanly on **iOS**, **Android**, and **Web** (`web.output: "single"` in `app.json`). Do not add native-only code paths without clean `Platform.OS === 'web'` handling.
- **5-tab bottom navigation** in `src/app/_layout.tsx` (using `getPenpalAccent(activeLanguage, isDark)` for crisp dark-mode contrast):
  - `src/app/index.tsx` — **Talk** (`PenpalDropdown` dialect switcher, `LevelCheckModal` + starter banner, `Echo 1st` 2-step shadowing flow, conversation canvas with Fluency/Vibe Meter & Concept Notes, `MomentBanner`, Lens handoff banner, `LetterTakeawaysModal`, 2-level `ReplySparksDrawer`, push-to-talk dock)
  - `src/app/practice.tsx` — **Practice** (`PenpalDropdown`, `LevelCheckModal`, 5 compact modes: Echo & Shadow, Vocab Flashcards & Conjugation Muscle `Cards`, Everyday Moments roleplays, Gentle Recall, Listen & Catch)
  - `src/app/camera.tsx` — **Lens** (`PenpalDropdown`, dynamic `getRubyLabel` toggle, `nativeLanguage` translation, live camera instant text translation, photo capture & library picker, tap-to-inspect word overlays, offline sample signs)
  - `src/app/journal.tsx` — **Journal** (horizontal scrollable language filter strip, searchable saved past letters + familiarity-tracked personal phrasebook with Practice handoff)
  - `src/app/settings.tsx` — **Settings** (Firebase Google Sign-In & Cloud Sync, Gemini API key & models, **Native / Explanation Language** picker, active penpal comfort level + 1-Min Voice Level Check-In + **Languages & Dialects Swap** list, reading/voice/Echo-First/Lens aids, **About Penpal · AI-Generated Project** disclosure card, and hidden Back-Alley Bonus Easter egg)
- **Web 5-tab bar & Cross-Platform Motion System (`src/components/Motion.tsx` & `react-native-web`):** Keep the `Platform.OS === 'web'` overrides in `src/app/_layout.tsx` — `tabBarStyle` (`height: 64`, `paddingTop: 4`, `paddingBottom: 4`), `tabBarItemStyle` (`height: 56`, `paddingVertical: 4`), `tabBarIconStyle` (`flexGrow: 0, flexShrink: 0, flexBasis: 'auto', height: 26, marginBottom: 2`), and `tabBarLabelStyle` (`lineHeight: 14, flexShrink: 0`) — so `react-native-web` never collapses tab icons or clips bottom labels across all 5 tabs while leaving native safe-area tab sizing untouched. All interactive controls, pills, cards, and bottom tabs (`TactileTabBarButton`) use `TactilePressable` (spring scale/opacity press feedback preserving flex/base opacity without extra wrapper views, keeping custom gestures on `PushToTalkDock`'s central mic button and `CameraWordOverlay`'s full-frame tap catcher). All app modals (`PenpalDropdown`, `LevelCheckModal`, `LetterTakeawaysModal`) use `AnimatedModal` (driving enter+exit backdrop fade and sheet/dialog spring transitions before unmounting, replacing raw `<Modal>` outside `Motion.tsx`), and floating word-tap/Lens tooltips use `AnimatedPopover`. In `src/components/Motion.tsx`, keep web-compatible `Easing.bezier(...)` constants (`SMOOTH_EASING`, `WAVE_EASING`) on all Reanimated animations so Web renders with zero `[Reanimated] Selected easing is not currently supported on web` warnings.

### Audio, Microphone & File System (Expo SDK 58)
- **Use `expo-audio`** (`useAudioRecorder`, `useAudioRecorderState`, `createAudioPlayer`, `setAudioModeAsync`), **never** deprecated `expo-av`.
- **Use `expo-file-system` v2 class API** (`File`, `Directory`, `Paths`), **never** legacy `readAsStringAsync`/`writeAsStringAsync`.
- **iOS speaker routing invariant (all recording surfaces):** Call `setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })` right before starting recording, and reset `allowsRecording: false` right after stopping (including on cancel/error/unmount) across **every** recording surface — `PushToTalkDock`, `EchoStudio`, `RecallDeck`, `FlashcardsStudio` (inline spoken Conjugation & Accent checks), and `LevelCheckModal` — so playback always routes through the main loudspeaker instead of the earpiece.
- **Dual push-to-talk gesture invariant:** `src/components/PushToTalkDock.tsx` intentionally supports **both** press-and-hold (`>= 400ms` sends on release) and tap-to-start / tap-to-stop, plus a cancel (`✕`) button, a compact keyboard fallback for quiet places, and the dock lightbulb toggle for collapsed 2-level hints. Do not remove either recording mode.
- **Gender-matched TTS, Prompted Voice Design, end-to-end Listen timeout/watchdog hardening & graceful `expo-speech` fallback:** Every `PenpalProfile` declares `gender: PenpalGender` (`'female' | 'male' | 'neutral'`) matching its character persona and portrait, and its `geminiVoiceName` MUST match `gender` (enforced by `isGeminiVoiceMatchingGender()` in unit tests). `src/services/geminiVoices.ts` (Node-importable via lazy AsyncStorage) assigns unique, catalog-verified fallback `regionalVoiceId`s across all 16 packs (Lyon `fr`, casual Berlin `de`, distinct English & Chinese dialect fallbacks), pre-warms Prompted Voice Design silently on dialect switch (`prewarmDesignedVoiceForLanguage`, gated on `!settings.quotaSaverMode`, `VOICE_DESIGN_PREWARM_TIMEOUT_MS = 25_000`), enforces a **`15s` on-demand timeout (`VOICE_DESIGN_TIMEOUT_MS = 15_000`)** plus a **5-minute per-language negative-cache cooldown** (`VOICE_DESIGN_FAILURE_COOLDOWN_MS`) on failed/timed-out `POST /v1beta/voices` calls (while external caller `AbortSignal` aborts bail promptly without caching a failure). `src/services/gemini.ts` enforces **`12s` per-attempt (`TTS_ATTEMPT_TIMEOUT_MS = 12_000`)** and **`18s` total failover synthesis deadline (`TTS_TOTAL_DEADLINE_MS = 18_000`)** with immediate `AbortSignal` short-circuiting. `src/services/speech.ts` (backed by pure-TS `src/utils/speechWatchdog.ts`) performs **synchronous preemptive cancellation** in `stopAllAudioPlayback()`, `playAudioUri()`, and `speakWithGeminiVoice()` (`speechGeneration`, `activeSpeechController`, `activeCleanup`), enforces a **`5s` start-stall watchdog (`PLAYBACK_START_STALL_MS = 5_000`)** and clamped hard max-duration watchdogs (`10s..45s` for Web/native audio, `8s..35s` for `expo-speech`), preserves actual playback rates (`clampPlaybackRate` `0.65..1.15`, `isSlow = rate <= 0.85`), keys cached TTS clips by normalized TTS model tier (`v7:${language}:${modelTier}:...`), and restores smooth `expo-speech` fallback via lazily cached `pickBestDeviceVoice()` when offline/no-key, when `preferDeviceVoice: true` (`quotaSaverMode` single-word taps — zero red error banner), or on Gemini TTS timeouts/errors (localized in `SpeechStatusBanner.tsx` via `ui.speechBanner.timedOutFallback` / `timedOutStopped`).
- **Pure-TS binary/audio helpers:** `src/utils/audioWav.ts` implements base64 encode/decode and 16-bit PCM-to-WAV wrapping in pure TypeScript without Node's `Buffer` so it runs identically in Hermes (iOS/Android), Web browsers, and Node tests.

### Camera Lens (`expo-camera` + `expo-image-picker`, Expo SDK 58)
- **Lifecycle & focus invariant:** `CameraView` must only mount when the Lens screen is focused (`useIsFocused()`), in live mode, with camera permission granted and camera available — unmount cleanly on blur or whenever viewing a captured photo or sample sign.
- **Serialized live scan & clean cancellation:** Live viewfinder translation must serialize requests (never overlap concurrent Gemini calls) and cancel cleanly via `AbortController` / mounted checks on tab blur or when the user taps Capture so stale live scans never clobber a captured photo.
- **`react-native-web` `ResizeObserver`/`onLayout` keyed-container invariant:** In `src/app/camera.tsx`, keep explicit distinct React keys (`key="lens-live"` and `key="lens-frozen"` on the mode `ScrollView`s, plus `key={`frozen-frame-${viewMode}`}` on the frozen photo/sample frame) so `react-native-web` cleanly re-attaches `ResizeObserver` and fires `onLayout` on mode transitions, ensuring `CameraWordOverlay` always mounts with valid dimensions on Web.
- **Pure-TS coordinate projection:** Normalized `0..1000` `[ymin, xmin, ymax, xmax]` clamping, `contain`/`cover` frame projection, and padded word hit-testing live in pure-TS `src/utils/cameraGeometry.ts`.
- **Offline multi-language sample signs:** Maintain rich, authentic everyday signs/menus for all supported languages in `src/constants/cameraSamples.ts` (`ja`, `fr`, strictly Traditional Chinese `zh-TW`, authentic Henan dialect `zh-HEN`, Hong Kong Cantonese `yue`, Seoul Korean `ko`, Mexican Spanish `es`, Berlin German `de`, US English `en-US`, UK English `en-GB`, Cajun English `en-CAJ`, Imperial Chinese `zh-CL`, and hidden bonus Street Chinese `zh-LM`) so Lens works immediately offline and on Web/simulators without camera access or an API key.

### Gemini AI Integration
- **Client-direct BYOK:** The Gemini API key is stored locally via `AsyncStorage` (Settings) or pre-populated via `EXPO_PUBLIC_GEMINI_API_KEY` in the single unified gitignored `.env` file (bootstrapped with `make env-init`). Do **not** hardcode keys or introduce a mandatory backend server unless explicitly requested.
- **Single-turn & 2-stage multimodal JSON contracts (all honoring `nativeLanguage`):**
  - **Talk (~60% compact non-ruby schema + 20s timeout/retry + learner memory):** `src/services/gemini.ts` sends recorded audio via `inlineData` + recent history (`slice(-8)`) + optional `scenarioContext` + `nativeLanguage` + per-dialect `learnerMemory` (`weakSoundHints` & `recentBridgedWords`) to `settings.chatModel` (default `gemini-3.5-flash-lite`) with cross-platform `AbortController` 20s timeout, 1 retry on timeout/429/5xx/network errors, `maxOutputTokens: 2048`, and `getTurnResponseSchemaForLanguage(language)` (`COMPACT_TURN_RESPONSE_SCHEMA` omits `segments` on `rubySystem === 'none'` packs for ~60% fewer output tokens while `parseGeminiTurnResponse()` computes punctuation-attached word segments locally and deduplicates `fluency.upgradeSuggestion` === `recast`; CJK ruby packs retain full `GEMINI_TURN_RESPONSE_SCHEMA` with chunked word/idiom guidance).
  - **Practice (2-stage blind audio-first), Level 2 Hints & Level Check-In:** `src/services/geminiPractice.ts` (20s `AbortController` timeout + 1 retry) evaluates Echo/Recall via a **2-stage blind audio-first** pipeline: Stage 1 sends raw audio + `buildBlindAudioTranscriptPrompt()` *without* `targetText` (`GEMINI_BLIND_TRANSCRIPT_SCHEMA`, `temperature: 0.1`, `maxOutputTokens: 512`) so Gemini cannot snap or fake-praise garbled/silent audio; Stage 2 sends a cheap text-only `buildEchoCoachFromTranscriptPrompt()` (`maxOutputTokens: 1024`) comparing blind ground truth against `targetText` (falling back gracefully to the hardened single-pass prompt if Stage 1 fails or returns unparseable text). Also handles `GEMINI_REPLY_SPARKS_SCHEMA` (Level 2 reply ideas) and `GEMINI_LEVEL_CHECK_SCHEMA` (`assessLevelCheckWithGemini` + pure offline fallback `estimateLevelOffline`, which caps at `'conversational'` unless a `'local'`-tier probe is answered cleanly).
  - **Camera Lens:** `src/services/cameraTranslation.ts` uses the same REST endpoint pattern with `GEMINI_CAMERA_TRANSLATION_SCHEMA` and `nativeLanguage`.
- **TTS resilience, per-language sticky tier & Quota Saver Mode (`settings.quotaSaverMode`):** `synthesizePenpalSpeech` maintains a **per-language `stickyTtsModelByLanguage` Map** (so a 429 in one dialect never downgrades other languages), preserves `speechConfig.languageCode` (`yue-HK`, etc.) on non-3.8 failover, safely invalidates expired designed voices per-language without clobbering others, wraps raw PCM into WAV via `pcm16ToWavBytes`, and persists it via `src/services/audioFiles.ts`. `migrateTtsModel()` preserves explicit `gemini-3.8-flash-tts` choices (migrating only empty/retired `gemini-2.5-*`/`gemini-3.1-*`). Enabling **Save API quota** (`settings.quotaSaverMode`) in Settings pauses auto-play (`autoPlayReply: false`), suppresses background Prompted Voice Design pre-warming, and routes single-word taps to `lookupWordLocally()` + device voice.
- **Keep pure logic testable in Node (via `tests/ts-loader.mjs`):** All pure-TS engine/registry/data modules (`src/languages/*`, `src/services/penpalPrompt.ts`, `src/services/practicePrompt.ts`, `src/services/cameraTranslation.ts`, `src/services/gemini.ts`, `src/services/geminiPractice.ts`, `src/services/geminiVoices.ts`, `src/services/wordLookup.ts`, `src/utils/cameraGeometry.ts`, `src/utils/speechWatchdog.ts`, `src/constants/penpals.ts`, `src/constants/cameraSamples.ts`, `src/constants/practiceData.ts`, `src/utils/audioWav.ts`, and `src/utils/syncMerge.ts`) must stay cleanly importable in Node (`geminiVoices.ts` and `wordLookup.ts` lazy-import AsyncStorage dynamically) so `npm test` can import and test them directly without mocks.
- **Node 24 test loader invariant:** `npm test` runs `node --import ./tests/ts-loader.mjs --test tests/*.test.ts`. `tests/ts-loader.mjs` uses Node 24's built-in `registerHooks` from `node:module` to resolve `@/*` → `src/*` and extensionless relative imports → `.ts`, so all `src/` files MUST keep standard extensionless `@/` imports cleanly compatible with both Metro and `node --test` (do not add `.ts` extensions to `src/` imports).

### Firebase Auth & Per-Dialect Cloud Firestore Sync (Optional, Local-First)
- **Local-first invariant:** The app must remain 100% usable without Firebase configured or without signing in. `src/services/firebase.ts` returns `null` cleanly when `EXPO_PUBLIC_FIREBASE_*` vars are absent, and `src/context/AuthContext.tsx` only mounts `<NativeGoogleAuthBridge>` when native Google OAuth client IDs are present (avoiding `expo-auth-session` `invariantClientId` errors).
- **Never sync `geminiApiKey` to Firestore; per-setting & per-language UTC timestamps:** `pickSyncableSettings()` in `src/utils/syncMerge.ts` intentionally strips `geminiApiKey` so user API keys stay private per-device, while syncing preferences including `quotaSaverMode`, `nativeLanguage`, `enabledLanguages`, `levelCheckedAt`, `levelUpdatedAt`, `echoBeforeReply`, `unlockBonusLanguages`, `cameraLiveScanEnabled`, `showPronunciationTips`, `showFurigana`, `showMeaningByDefault`, models, and per-language `levels`. `applyRemoteSettings()` protects per-language `levels` with `levelUpdatedAt` UTC timestamps (5-min clock-drift guard) and `PenpalContext` stamps `settingUpdatedAt.activeLanguage` on every conversation/dialect switch.
- **Per-dialect Firestore partitioning & targeted dialect queries:** Each dialect's progress is stored and synced independently so users can freely swap dialects in/out via `toggleLanguageEnabled()` without losing history:
  - `users/{uid}/meta/preferences` — `SyncableSettings` (non-secret app preferences)
  - `users/{uid}/dialects/{dialectCode}` — `DialectProgress` (`language`, `level`, `levelCheckedAt`, `lastPracticedAt`, `conversationCount`, `phraseCount`, `naturalPhraseCount`, non-regressing `cardFamiliarity`, `weakSoundHints`, `recentBridgedWords`, `updatedAt`)
  - `users/{uid}/dialects/{dialectCode}/conversations/{conversationId}` — per-dialect letters
  - `users/{uid}/dialects/{dialectCode}/phrases/{phraseId}` — per-dialect saved phrases
- **Targeted sync, legacy migration & Web storage safety:** `syncDialectProgressWithCloud()` performs a fast single-dialect pull/merge/push when re-enabling a dialect while signed in. `syncFullProgressWithCloud()` uses `collectTargetSyncDialects()` to query `conversations`/`phrases` subcollections **only** for remote `dialects` docs ∪ enabled/active dialects ∪ dialects with real local chats/phrases/cards/learner memory (avoiding 36-read fan-out across untouched/hidden dialects) AND reads legacy flat `users/{uid}/conversations` & `users/{uid}/phrases`. On Web (`Platform.OS === 'web'`), `saveConversations()` in `src/services/storage.ts` strips inline base64 `data:` `audioUri`s via `stripInlineAudioDataUris()` before writing to `localStorage` (preventing ~5MB Web quota overflow while keeping native `file://` URIs and live in-memory playback intact); per-dialect learner memory (`weakSoundHints` & `recentBridgedWords`, capped at 6 each) persists locally under `'penpal:learner_memory:v1'`.
- **Synced metadata, non-regressing mastery & sanitization:** `sanitizeConversationForCloud()` strips device-local `file://`, `blob:`, and `data:` `audioUri` values plus `undefined` fields while retaining Everyday Moment scenario metadata (`scenarioId`, `scenarioTitle`, `scenarioContext`, `scenarioPocketPhrases`). `mergeConversations()` restores matching local `audioUri` entries. `cardFamiliarityByLanguage` persists locally under `'penpal.cardFamiliarity.v1'` and merges via `mergeCardFamiliarity()` (`natural > warming_up > new`) so mastery never regresses. `SavedPhrase` syncs `familiarity`, `lastPracticedAt`, and `source` (`recast` | `penpal` | `spoken` | `camera` | `practice`).
- **Security rules:** Keep `firestore.rules` scoped strictly to `request.auth != null && request.auth.uid == userId` across `/users/{userId}/meta/**`, `/users/{userId}/dialects/{dialectId}/**` (plus nested `conversations` and `phrases`), and legacy flat `/conversations` & `/phrases`.

### Android APK Build Workflow (`make apk`) & Unified `.env` Configuration
- **Targets & scripts:** `Makefile`, `scripts/build-apk.sh`, `eas.json`, and `package.json` (`apk`, `apk:debug`, `apk:eas`) provide a repeatable sideloadable Android APK workflow:
  - `make env-init` — creates the single unified gitignored `.env` from `.env.example` if one does not already exist.
  - `make apk` — builds a standalone, sideloadable release APK (`./penpal.apk`) locally via Expo CNG (`npx expo prebuild --platform android --no-install`) + Gradle (`assembleRelease`), preserving `package.json` scripts and auto-detecting `$HOME/.local/bin`, `JAVA_HOME` (JDK 17+), and `ANDROID_HOME`.
  - `make apk-debug` / `make apk-clean` — debug APK (connects to Metro) or clean CNG regeneration + release APK.
  - `make apk-eas` — builds an internal sideloadable APK in the cloud via Expo EAS (`eas.json` `apk` profile) when no local Android SDK is installed (sync gitignored `.env` values to EAS with `npx eas-cli@latest env:push --path .env`).
  - `make apk-check` / `make clean-native` — preflight environment + redacted `.env` status check and cleanup of generated `android/`, `ios/`, and `./penpal.apk`.
- **Single unified gitignored `.env` file:** All local config (`EXPO_PUBLIC_GEMINI_API_KEY`, `EXPO_PUBLIC_FIREBASE_*`, and `EXPO_PUBLIC_GOOGLE_*`) lives in one `.env` file (bootstrapped via `make env-init` from `.env.example`). `.gitignore` ignores `.env`, `.env*.local`, `google-services.json`, and `GoogleService-Info.plist`. Both Expo dev/export (`npm start`, `npx expo export`) and `scripts/build-apk.sh` (`load_local_env_file`) automatically read non-empty `EXPO_PUBLIC_*` vars from `.env` without overriding already-exported shell env vars. Both `make apk-check` and `make apk` print redacted configuration status lines and **never** echo raw API key values.
- **CNG & permission invariants:** Never commit generated `android/`, `ios/`, `*.apk`, or `dist/` (all gitignored). Keep `expo.android.package` & `expo.ios.bundleIdentifier` (`com.penpal.app`) in `app.json`, and keep a valid `microphonePermission` string on the `expo-image-picker` plugin (never `false`, which injects `tools:node="remove"` and strips `RECORD_AUDIO` from the generated Android manifest).

### Visual Design System, Calm Anti-Bloat Invariants & Character Portraits
- Warm stationery palette in `src/constants/theme.ts`: cream paper (`#FAF6F0`), paper cards (`#FFFFFF`), dark mode espresso (`#161412`), serif titles, sage (`#4F775A`) for natural recasts, amber (`#B97828`) for mixed-language bridges, distinct light/dark accent colors per penpal, and `getPaperCardShadow(isDark)` for warm paper surface elevation without nested wireframe `borderWidth` clutter on tinted inset sub-cards.
- **Calm, anti-bloat mobile UI invariants (390×844):**
  - **Talk (`src/app/index.tsx` & `TurnCard.tsx`):** Single-row letter title bar with an `options-outline` tune popover (`AnimatedExpand`) housing `Echo 1st`, `Accent Guide`, and reading-aid toggles; non-truncating compact offline notice (`ui.talk.offlineCompactNote`); `KEEP A PHRASE` deduplicated against `expressionNotes` and collapsed by default behind a 1-line inline disclosure toggle (`ui.talk.phrasesToKeep` / `phraseToKeepSingle`).
  - **Practice (`src/app/practice.tsx`, `EchoStudio.tsx`, `FlashcardsStudio.tsx`):** No redundant `Practice · <Name>` sub-header and no decorative non-interactive `Mouth-feel drill` / `Spoken reflex` badges; cohesive elevated one-thumb Echo and Flashcards stages keeping familiarity pills and stepper cleanly above the bottom tab bar at 390×844.
  - **Camera Lens (`src/app/camera.tsx`, `WordInspectorCard.tsx`):** No redundant `Camera Lens · <Name>` sub-header or duplicate tap hint; frozen sample sign capped at `maxHeight: 310` on narrow mobile widths (`<480px`) with exact aspect-ratio alignment so `WordInspectorCard` sits cleanly above the bottom tab bar when a word is tapped.
  - **Settings (`src/app/settings.tsx`, `PenpalDropdown.tsx`):** Learner-first ordering placing `My Language & App UI` and a compact 5-pill active comfort level selector above the fold; unconfigured Firebase reduced to a discreet 1-line footer note (`ui.settings.firebaseFooterNote`); inline 13-row dialect list replaced by a single mini-avatar-stack CTA (`ui.settings.managePenpalsCta`) launching `PenpalDropdown` directly in `swap` mode (`externalOpen`, `initialView="swap"`, `hideTrigger`); crisp white `<Switch>` thumbs (`thumbColor="#FFFFFF"` + Web `activeThumbColor: '#FFFFFF'`) everywhere.
- **Ghibli-style penpal sprites & Optional Character Expressions (`PenpalAvatar`):** All 13 penpals have bundled `320×320` default circular watercolor portraits (`assets/images/penpals/<penpalId>.jpg`) plus optional `280×280` expressive portraits (`assets/images/penpals/<penpalId>_{listening,talking,confused,surprised}.jpg`), mapped in `src/constants/penpalAvatars.ts` (`PENPAL_AVATARS`) and rendered via `src/components/PenpalAvatar.tsx` (`expo-image` with accent ring and monogram fallback).
- **Optional Character Expressions Invariant (Mandatory):** Character expression sprites are **strictly optional** per character (`PENPAL_AVATARS: Partial<Record<PenpalId, PenpalAvatarEntry>>` where `expressions?: Partial<Record<PenpalExpression, PenpalAvatarSource>>`). Never require every character to define all expressions — `resolveAvatarEntry()` in pure-TS `src/utils/avatarExpression.ts` seamlessly skips any missing expression and falls back to `entry.default` (and `PenpalAvatar` falls back to the monogram if no portrait exists). Reactive live UI state (`listening` > `talking` > `confused` > `surprised` > `messageMood` > `happy`) is computed via `inferLivePenpalExpression()`, and Gemini Talk turns may return an optional `penpalMood` (`happy`, `surprised`, `talking`, `confused`).
- **Pure-TS registry separation invariant:** Keep all static image `require(...)` calls strictly inside `src/constants/penpalAvatars.ts` — **never** inside `src/languages/` — so the modular language registry stays 100% pure TypeScript for direct `node --test` execution without Metro asset loaders.
- Design for **390px mobile width** first (avoid horizontal clipping in headers/cards), centered at `MaxContentWidth = 680` on wider screens.

---

## 4. Key Files Map

### Screens (`src/app/`)
- `src/app/_layout.tsx` — Root `SafeAreaProvider`, `AuthProvider`, `PenpalProvider`, and 5-tab navigator (`Talk`, `Practice`, `Lens`, `Journal`, `Settings`) with `getPenpalAccent` dark-mode contrast
- `src/app/index.tsx` — Talk screen with `PenpalDropdown`, `LevelCheckModal`, 2-step `Echo 1st` mode, voice/text turn orchestration (`fluency`, `expressionNotes`, `nativeLanguage`), Moment banner, Lens handoff, Takeaways modal, and 2-level hints
- `src/app/practice.tsx` — Practice Studio screen with `PenpalDropdown`, `LevelCheckModal`, adaptive `level` + `weakSoundHints` deck prioritization (`buildPracticeDeck(..., { level, weakSoundHints })` + calm `Focusing on:` header chip), and 5 modes (`Echo`, `Cards`, `Moments`, `Recall`, `Listen`) with phrasebook handoff
- `src/app/camera.tsx` — Camera Lens screen with `PenpalDropdown`, `getRubyLabel` pill, `nativeLanguage` Vision prompts, focus-gated live viewfinder, serialized live scan, photo capture/picker, and offline sample signs
- `src/app/journal.tsx` — Horizontal scrollable dialect filter strip, searchable saved letters (with Moment badges) & familiarity-tracked phrasebook with Practice handoff
- `src/app/settings.tsx` — Firebase Google Sign-In & Cloud Sync, Gemini API key & models, Native/Explanation Language picker, active penpal comfort level + 1-min Voice Level Check-In + Languages & Dialects Swap list, reading/voice/Echo-First/Lens toggles, About Penpal AI-generated project card, and hidden Back-Alley Bonus (`zh-LM`) Easter egg

### UI Components (`src/components/`)
- `src/components/Motion.tsx` — Shared Reanimated motion primitives (`TactilePressable` spring scale/opacity press wrapper, `AnimatedModal` enter+exit backdrop/sheet/dialog wrapper replacing raw `<Modal>`, `AnimatedPopover` spring tooltip wrapper, `AnimatedSheet`, `AnimatedExpand`, layout transitions, and live waveform bars) using web-compatible `Easing.bezier` curves for zero Reanimated web console warnings
- `src/components/PenpalAvatar.tsx` — Circular Ghibli-inspired penpal character portrait (`expo-image`, optional `expression?: PenpalExpression`, accent ring via `getPenpalAccent`, graceful `default` & monogram fallback) wired across Talk, Dropdown, PushToTalkDock, Practice (`EchoStudio` & `ListenCatchCard`), Level Check-In, Lens (`WordInspectorCard` & Sample cards), and Settings
- `src/components/PenpalDropdown.tsx` — Compact 390px-safe dropdown trigger pill (`{name} · {nativeLanguageLabel}`) & warm modal sheet with family-grouped **Choose penpal** (level badges, phrase counts, 1-min check footer) and **Swap dialects** toggle manager
- `src/components/LevelCheckModal.tsx` — 5-step (3–5 tier) organic 1-minute voice level check-in modal (`first_words`..`local`, `Step X of N` + `ui.levels[tier]` pill, `expo-audio` with guaranteed `finally` iOS speaker routing reset, quiet text fallback, guilt-free skip, Gemini multimodal assessment + `estimateLevelOffline` fallback, and warm pace recommendation card)
- `src/components/FlashcardsStudio.tsx` — Tactile 3-deck study studio (`Vocab`, `"Accent & Flow"` × 6 phonology drill cards per pack, and **Conjugation Muscle** for `fr`/`es`/`de` × 16 & `ja`/`ko` × 12) with inline spoken **Speak & Check** voice evaluation (`expo-audio` + A→B playback compare + guaranteed speaker routing reset) on both Accent & Flow and Conjugation Muscle, tappable `miniPattern` audio chips, and non-regressing familiarity tracking
- `src/components/FuriganaText.tsx` — Interactive word-tap + Japanese Furigana / Chinese Pinyin (`zh-TW`, `zh-HEN`, `zh-CL`, `zh-LM`) / Cantonese Jyutping (`yue`, `粵拼`) ruby renderer supporting `TextSegment.parts`, offline `lookupWordLocally()` popover (`grammarTag` / `pronunciationNote`), and device-voice taps in `quotaSaverMode`
- `src/components/TurnCard.tsx` — User transcript, 4-step organic Fluency/Vibe Meter + local upgrade suggestion, bridge pills, gentle recast, collapsible voice-only mouth-feel cue, and penpal reply cards with collapsible Concept/Expression Notes (hiding redundant `Peek meaning` on identical intra-lingual English turns)
- `src/components/VoiceFeedbackCard.tsx` — Pre-commit voice review & `Echo 1st` coaching card with Pronunciation vs. Natural A→B compare toggle, `0.75×` slow toggle, `Loop 2×`, and `Retry full reply`/`Retry full echo` focused drill CTA
- `src/components/PushToTalkDock.tsx` — Dual push-to-talk / tap-to-talk recorder dock (`expo-audio` + `expo-haptics`), keyboard fallback, and hints toggle
- `src/components/ReplySparksDrawer.tsx` — Collapsed-by-default 2-level progressive hint tray (Level 1 target-language clarification + Level 2 spoken-inspiration reply ideas)
- `src/components/MomentBanner.tsx` — Collapsible Everyday Moment scenario postcard & tap-to-hear Pocket Phrases banner in Talk
- `src/components/LetterTakeawaysModal.tsx` — Stationery modal surfacing words bridged, natural recasts, and memorable phrases from a Talk letter
- `src/components/EchoStudio.tsx` — Echo & Shadow voice practice studio with side-by-side replay, Gemini mouth-feel coaching (`PracticeCoachingCard`), and soft familiarity pills
- `src/components/MomentsGrid.tsx` — Everyday Moments roleplay browser with tap-to-hear Pocket Phrases and Talk launch
- `src/components/RecallDeck.tsx` — Gentle Recall (*Say It Your Way*) veiled cue deck with spoken evaluation, progressive hints, and familiarity pills
- `src/components/ListenCatchCard.tsx` — Ear-first Listen & Catch comprehension card (`1.0×` / `0.75×`) with veiled script & meaning reveal
- `src/components/CameraWordOverlay.tsx` — Live floating translation pills and frozen captured/sample interactive word hit-test overlays
- `src/components/WordInspectorCard.tsx` — Stationery word inspector with Furigana/Pinyin, audio, cultural note, phrasebook save (`source: 'camera'`), and *"Ask [Penpal]"* handoff
- `src/components/SpeechStatusBanner.tsx` — Global floating Gemini TTS progress/error notice pill with cancel action (`stopAllAudioPlayback()`) and `localizeSpeechError()` mapping timeout/error notices across all 9 locales
- `src/components/SampleSignCanvas.tsx` — Tactile offline chalkboard/menu sign renderer aligned 1:1 to normalized `0..1000` boxes

### Modular Language Registry (`src/languages/`)
- `src/languages/types.ts` — `LanguagePack`, `PenpalProfile` (with `accentDark`), `CameraSampleSign`, `ClarificationTemplates`, and offline Echo demo contracts
- `src/languages/nativeLanguages.ts` — 9 selectable user `NativeLanguageCode` definitions (`NATIVE_LANGUAGES`, `getNativeLanguagePromptName`)
- `src/languages/helpers.ts` — Shared pure-TS helpers for language packs
- `src/languages/registry.ts` — Central `LANGUAGE_PACKS` registry (`ALL_LANGUAGES`, `CORE_LANGUAGES`, `BONUS_LANGUAGES`, `getLanguagePack`, `getVisibleLanguages`, `supportsRubyReadings`, `getRubyLabel`, `getPenpalAccent`, `buildDefaultLevels`)
- `src/languages/packs/{ja,fr,zh-TW,zh-HEN,yue,ko,es,de,en-US,en-GB,en-CAJ,en-TX,zh-CL,zh-LM,en-STR,en-MOB}.ts` — Self-contained language & dialect packs (16 total: profiles, prompts, `userAccentGuide`, `dialectStarterMarkers`, TTS cues, sample chats with `fluency` & `expressionNotes`, Everyday Moments, Echo items, Reply Sparks, Camera signs, 5-tier Level Check prompts, Vocab Flashcards, 6 `accentCards` per pack, and `conjugationCards` for `fr`/`es`/`de`/`ja`/`ko`)

### Constants, Context, Hooks & Types
- `src/types/penpal.ts` — Core TypeScript contracts for turns, `FluencyAssessment`, `ExpressionNote`, `SoundSpotlight`, `LevelCheckPrompt`/`LevelCheckAssessment`, `DialectProgress`, `VocabFlashcard`, `ConjugationCard`, conversations, phrases, settings (`nativeLanguage`, `enabledLanguages`, `levelCheckedAt`, `echoBeforeReply`), Camera Lens, and Practice Studio
- `src/constants/penpals.ts` — Dynamic `PENPALS`, `DEFAULT_SETTINGS`, starter/sample conversation builders derived from `src/languages/registry.ts`
- `src/constants/penpalAvatars.ts` & `assets/images/penpals/*.jpg` — Static Metro image `require(...)` map for all 13 `320×320` default portraits + optional `280×280` expression sprites (`listening`, `talking`, `confused`, `surprised`; kept outside `src/languages/` so language packs remain pure TS)
- `src/constants/cameraSamples.ts` — Dynamic offline Camera Lens sample signs derived from `LANGUAGE_PACKS`
- `src/constants/practiceData.ts` — Dynamic Everyday Moments, curated Echo items, Level Check prompts, Vocab Flashcards, Conjugation Cards, clarification hint builders, offline reply sparks, and offline mouth-feel demos derived from `LANGUAGE_PACKS`
- `src/constants/theme.ts` — Warm stationery color tokens, typography, radii, and spacing
- `src/context/AuthContext.tsx` — Cross-platform Google Sign-In via Firebase Auth + `expo-auth-session`
- `src/context/PenpalContext.tsx` — Registry-driven app state, `AsyncStorage` persistence (including `cardFamiliarityByLanguage`), `toggleLanguageEnabled()`, `markLevelChecked()`, `getDialectProgress()`, Practice/Lens cross-tab handoffs, and per-dialect Firestore cloud sync
- `src/i18n/translations.ts` & `src/hooks/use-i18n.ts` — Pure-TS 9-locale UI translation catalog (537+ leaf keys per locale across `en`, `zh-TW`, `zh-CN`, dedicated Traditional HK Cantonese `yue`, `ja`, `fr`, `ko`, `es`, `de`) with 100% recursive leaf-key and `{placeholder}` parity, localized `languageNames` (16 dialects) and `languageFamilies` (7 families), `resolveUiLocale()` (1:1 including `yue`), batchim-safe Korean templates, `ja` `アクセント` copy, and complete coverage of all screens, modals, practice modes, voice feedback, Reply Sparks, Camera Lens, and speech status notices
- `src/hooks/use-color-scheme.ts` & `src/hooks/use-color-scheme.web.ts` — Platform color scheme hooks
- `src/hooks/use-theme.ts` — Theme color & dark-mode accessor hook
- `src/global.css` — Web base stylesheet

### Services, Utilities, Security, Build & Tests
- `src/services/gemini.ts` — Gemini REST client for Talk multimodal audio/text turns (`nativeLanguage`, `learnerMemory`, compact non-ruby schema, 20s timeout + 1 retry, `maxOutputTokens: 2048`), per-language sticky TTS synthesis with pack `ttsDialectCue`, and connection testing
- `src/services/geminiVoices.ts` — Pure-TS / Node-importable dialect voice spec table (unique fallback `regionalVoiceId`s across all 16 packs), background `prewarmDesignedVoiceForLanguage`, and 5-minute negative-cache cooldown on failed Prompted Voice Design calls
- `src/services/wordLookup.ts` — Pure-TS / Node-importable offline glossary (`lookupWordLocally()` with European noun/verb `grammarTag` & dialect `pronunciationNote`) + cached Gemini word lookup honoring `quotaSaverMode`
- `src/services/geminiPractice.ts` — Pure-TS Gemini REST client for 2-stage blind audio-first Echo/Recall coaching (20s timeout + 1 retry), Level 2 reply sparks, and 1-minute Level Check-In assessment (`assessLevelCheckWithGemini`)
- `src/services/cameraTranslation.ts` — Pure-TS Gemini Vision camera translation schema, prompts (`nativeLanguage`), parser, and REST client
- `src/services/penpalPrompt.ts` — Pure-TS Talk system instructions (registry-driven + `nativeLanguage`, fluency/vibe meter, expression notes, clarification guidance), JSON schema, segment normalization, and parser
- `src/services/practicePrompt.ts` — Pure-TS Echo/Recall mouth-feel coaching prompts/schemas, Level 2 sparks prompts/schemas, Level Check prompts/schemas + `estimateLevelOffline`, and `extractLetterTakeaways`
- `src/services/audioFiles.ts` — Cross-platform base64 reading & local audio persistence (`expo-file-system` v2)
- `src/services/speech.ts` — Unified playback coordinator (`expo-audio` + Web `Audio` + `expo-speech`) with synchronous preemptive cancellation, `5s` start-stall + max-duration watchdogs, and automatic timeout fallback to device voice
- `src/utils/speechWatchdog.ts` — Pure-TS / Node-importable playback rate clamping, audio/expo-speech watchdog estimators (`5s` start stall, `10s..45s` audio, `8s..35s` speech), and timeout notice constants
- `src/services/storage.ts` — `AsyncStorage` load/save helpers (`settings`, `conversations`, `phrases`, `cardFamiliarityByLanguage` under `'penpal.cardFamiliarity.v1'`) with safe legacy settings backfill
- `src/services/firebase.ts` — Lazy Firebase App, Auth (`AsyncStorage` persistence on native), and Firestore init
- `src/services/firebaseSync.ts` — Per-dialect Cloud Firestore bidirectional sync (`users/{uid}/dialects/{dialectCode}/...`, isolated `syncDialectProgressWithCloud`, full `syncFullProgressWithCloud` with legacy flat-collection migration)
- `src/utils/audioWav.ts` — Pure-TS base64 & RIFF/WAVE PCM-to-WAV header wrapping
- `src/utils/avatarExpression.ts` — Pure-TS optional avatar expression resolver (`resolveAvatarEntry` with graceful fallback to `default`) and deterministic live expression state machine (`inferLivePenpalExpression`)
- `src/utils/voiceSelection.ts` — Pure-TS Gemini TTS voice-gender guard (`isGeminiVoiceMatchingGender`, `getVoiceCharacterCue`) and `expo-speech` locale + gender voice matcher (`pickBestDeviceVoice`)
- `src/utils/cameraGeometry.ts` — Pure-TS `0..1000` box clamping, `contain`/`cover` frame projection, and padded word hit-testing
- `src/utils/syncMerge.ts` — Pure-TS conversation/phrase/settings/dialect-progress merge, non-regressing `mergeCardFamiliarity`, dialect grouping, cloud sanitization, and `geminiApiKey` stripping helpers
- `firestore.rules` — Per-user Cloud Firestore security rules for `/meta`, per-dialect `/dialects/{dialectId}` + nested `conversations`/`phrases`, and legacy flat collections
- `Makefile`, `scripts/build-apk.sh`, & `eas.json` — Standalone local/EAS sideloadable Android APK build workflow (`make apk`, `make apk-eas`, `make apk-check`)
- `tests/ts-loader.mjs` — Node 24 `module.registerHooks` loader resolving `@/*` and extensionless `.ts` imports for `npm test`
- `tests/penpal.test.ts`, `tests/camera.test.ts`, `tests/practice.test.ts`, `tests/i18n.test.ts`, `tests/listen-timeout.test.ts`, `tests/m1-dialect-engine.test.ts`, `tests/m2-dialect-packs.test.ts`, & `tests/pack-*.test.ts` — Unit test suites run via `node --test`

---

## 5. Verification & Git Hygiene

Before finishing any change:
1. Run `npm run typecheck` (`tsc --noEmit`) — must pass with 0 errors. Note: `tests/` is excluded from `tsconfig.json` because it uses Node's built-in `node:test` runner.
2. Run `npm test` (`node --import ./tests/ts-loader.mjs --test tests/*.test.ts`) — keep all suites (`penpal.test.ts`, `camera.test.ts`, `practice.test.ts`) passing and add tests for any changes to prompt parsing, segmentation, clarification hints, practice coaching, camera geometry/translation, sync merging, or WAV/audio utilities.
3. When modifying routes, native plugins, or platform-specific code, verify bundling with `npx expo export -p web` (and `ios`/`android` where relevant).
4. **Update `AGENTS.md` (Living Document):** Whenever a product decision, UX invariant, architecture pattern, Expo module/permission, or key file is added or changed, update `AGENTS.md` in the same change/milestone so this guide never goes stale.
5. Never commit `.env`, `.env*.local`, `google-services.json`, `GoogleService-Info.plist`, or real API keys. Keep `docs/screenshots/` updated if major UI changes ship.

---

## Expo Guidelines & SDK Rules

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

### Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

### Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

### Expo Services

- Use Expo Build (`eas build`, formerly EAS Build) to build and sign the app in the cloud without local Xcode or Android Studio.
- Use Expo Submit (`eas submit`, formerly EAS Submit) to submit builds to the app stores.
- Use Expo Update (`eas update`, formerly EAS Update) to ship over-the-air updates.

Run EAS CLI as `bunx eas-cli <command>` in Bun projects or `npx eas-cli@latest <command>` otherwise. Use that form wherever the docs show `eas <command>`.
Docs: https://docs.expo.dev/eas/index.md

### Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library, run `npx @expo/agent-cli status` to learn whether the app is compatible with Expo Go or needs a development build.
- Install packages with `npx @expo/agent-cli install <package>`, never with npm, yarn, pnpm, or bun add. It resolves SDK-compatible versions.
- Before you declare a task done, run `npm run typecheck`, `npm test`, and `npx @expo/agent-cli lint` (when available).
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Expo skills

For work on Expo apps or Expo Services, start with the `expo-overview` skill. If unavailable, ask the user whether to run `npx @expo/agent-cli agents:setup` to install Expo skills for their user account. Then read any relevant package skills listed below.

<!-- BEGIN EXPO PACKAGE SKILLS -->

## Package skills

No package skills are available.

Run `npx @expo/agent-cli skills:sync` after changing dependencies to refresh this index. Run `npx @expo/agent-cli skills:list` to see available package skills.

<!-- END EXPO PACKAGE SKILLS -->

Commands end with a `Suggested next:` section — suggested follow-up commands, not required steps. Run one only when it serves your current goal.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
