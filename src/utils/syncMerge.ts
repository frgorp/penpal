import type {
  AppSettings,
  DialectProgress,
  LanguageCode,
  PenpalConversation,
  PhraseFamiliarity,
  ProficiencyLevel,
  SavedPhrase,
  SyncableSettingField,
  TurnMessage,
} from '@/types/penpal';

export const ACTIVE_DEFAULT_CHAT_MODEL = 'gemini-3.5-flash-lite';
export const ACTIVE_DEFAULT_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const ACTIVE_FAILOVER_TTS_MODEL = 'gemini-3.8-flash-tts';

const RETIRED_CHAT_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
]);

const RETIRED_TTS_MODELS = new Set([
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
  'gemini-3.1-flash-tts-preview',
]);

export function migrateChatModel(model?: string | null): string {
  const trimmed = typeof model === 'string' ? model.trim() : '';
  if (!trimmed || RETIRED_CHAT_MODELS.has(trimmed)) {
    return ACTIVE_DEFAULT_CHAT_MODEL;
  }
  return trimmed;
}

export function migrateTtsModel(model?: string | null): string {
  const trimmed = typeof model === 'string' ? model.trim() : '';
  // Also migrate default gemini-3.8-flash-tts -> gemini-3.8-flash-lite-tts to prevent free-tier 429/503 voice-switching.
  if (!trimmed || RETIRED_TTS_MODELS.has(trimmed) || trimmed === 'gemini-3.8-flash-tts') {
    return ACTIVE_DEFAULT_TTS_MODEL;
  }
  return trimmed;
}

/**
 * Returns the ordered list of Gemini TTS models to try on transient 429/503 errors
 * so speech stays 100% Gemini-powered without ever falling back to robotic device TTS.
 */
export function getGeminiTtsFailoverModels(primaryModel?: string | null): string[] {
  const primary = migrateTtsModel(primaryModel);
  const candidates = [primary];
  if (primary === ACTIVE_DEFAULT_TTS_MODEL) {
    candidates.push(ACTIVE_FAILOVER_TTS_MODEL);
  } else if (primary === ACTIVE_FAILOVER_TTS_MODEL) {
    candidates.push(ACTIVE_DEFAULT_TTS_MODEL);
  } else {
    candidates.push(ACTIVE_FAILOVER_TTS_MODEL, ACTIVE_DEFAULT_TTS_MODEL);
  }
  return candidates;
}

export type SyncableSettings = Omit<AppSettings, 'geminiApiKey'> & {
  updatedAt?: string;
};

export const SYNCABLE_SETTING_FIELDS: SyncableSettingField[] = [
  'chatModel',
  'ttsModel',
  'autoPlayReply',
  'showFurigana',
  'showMeaningByDefault',
  'showPronunciationTips',
  'echoBeforeReply',
  'cameraLiveScanEnabled',
  'unlockBonusLanguages',
  'nativeLanguage',
  'enabledLanguages',
  'activeLanguage',
];

export const MAX_SETTINGS_CLOCK_DRIFT_MS = 5 * 60 * 1000;

export function parseUtcMillis(
  iso?: string,
  nowMs: number = Date.now(),
): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  if (ms > nowMs + MAX_SETTINGS_CLOCK_DRIFT_MS) {
    return null;
  }
  return ms;
}

function shouldPreferRemoteSetting(
  localTs: string | undefined,
  remoteTs: string | undefined,
  nowMs: number = Date.now(),
): boolean {
  const localMs = parseUtcMillis(localTs, nowMs);
  const remoteMs = parseUtcMillis(remoteTs, nowMs);
  if (localMs !== null && remoteMs !== null) {
    return remoteMs >= localMs;
  }
  if (localMs !== null && remoteMs === null) {
    return false;
  }
  // Either only remote has a valid timestamp, or neither has one (fresh device / legacy doc) -> prefer remote.
  return true;
}

function sanitizeSettingUpdatedAt(
  raw?: Partial<Record<SyncableSettingField, string>>,
  nowMs: number = Date.now(),
): Partial<Record<SyncableSettingField, string>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Partial<Record<SyncableSettingField, string>> = {};
  for (const field of SYNCABLE_SETTING_FIELDS) {
    const ts = raw[field];
    const parsed = parseUtcMillis(ts, nowMs);
    if (parsed !== null) {
      out[field] = new Date(parsed).toISOString();
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Stamps UTC ISO-8601 timestamps on the specific settings fields being modified.
 * Rejects/clamps future timestamps beyond the 5-minute clock-drift tolerance.
 */
export function stampUpdatedSettings(
  prev: AppSettings,
  next: AppSettings,
  changedFields: SyncableSettingField[],
  nowIso?: string,
  nowMs: number = Date.now(),
): AppSettings {
  if (changedFields.length === 0) {
    return next;
  }
  const parsedNow = nowIso ? parseUtcMillis(nowIso, nowMs) : null;
  const utcNow = new Date(parsedNow ?? nowMs).toISOString();
  const nextMap: Partial<Record<SyncableSettingField, string>> = {
    ...(sanitizeSettingUpdatedAt(prev.settingUpdatedAt, nowMs) ?? {}),
  };
  for (const field of changedFields) {
    nextMap[field] = utcNow;
  }
  const safePrevOverall =
    parseUtcMillis(prev.settingsUpdatedAt, nowMs) !== null ? prev.settingsUpdatedAt : undefined;
  return {
    ...next,
    settingUpdatedAt: nextMap,
    settingsUpdatedAt: latestIso(safePrevOverall, utcNow) ?? utcNow,
  };
}

const FAMILIARITY_RANK: Record<PhraseFamiliarity, number> = {
  new: 0,
  warming_up: 1,
  natural: 2,
};

function isValidFamiliarity(value: unknown): value is PhraseFamiliarity {
  return value === 'new' || value === 'warming_up' || value === 'natural';
}

function latestIso(...values: (string | undefined)[]): string | undefined {
  let best: string | undefined;
  for (const value of values) {
    if (!value || typeof value !== 'string') continue;
    if (!best || value.localeCompare(best) > 0) {
      best = value;
    }
  }
  return best;
}

function mergeLatestTimestampMap(
  local?: Partial<Record<LanguageCode, string>>,
  remote?: Partial<Record<LanguageCode, string>>,
): Partial<Record<LanguageCode, string>> | undefined {
  if (!local && !remote) return undefined;
  const merged: Partial<Record<LanguageCode, string>> = {};
  for (const source of [local, remote]) {
    if (!source) continue;
    for (const [lang, ts] of Object.entries(source) as [LanguageCode, string | undefined][]) {
      if (!ts || typeof ts !== 'string') continue;
      const existing = merged[lang];
      if (!existing || ts.localeCompare(existing) > 0) {
        merged[lang] = ts;
      }
    }
  }
  return Object.keys(merged).length > 0 ? merged : undefined;
}

function dedupeLanguageCodes(codes: LanguageCode[]): LanguageCode[] {
  const seen = new Set<LanguageCode>();
  const result: LanguageCode[] = [];
  for (const code of codes) {
    if (typeof code === 'string' && code.length > 0 && !seen.has(code)) {
      seen.add(code);
      result.push(code);
    }
  }
  return result;
}

/**
 * Extracts user preferences safe to sync to Firestore.
 * Intentionally excludes `geminiApiKey` so private API keys stay local on each device.
 */
export function pickSyncableSettings(
  settings: AppSettings,
  nowMs: number = Date.now(),
): SyncableSettings {
  const settingUpdatedAt = sanitizeSettingUpdatedAt(settings.settingUpdatedAt, nowMs);
  const parsedOverall = parseUtcMillis(settings.settingsUpdatedAt, nowMs);
  const effectiveUpdatedAt = new Date(parsedOverall ?? nowMs).toISOString();

  return {
    chatModel: settings.chatModel,
    ttsModel: settings.ttsModel,
    useGeminiVoice: settings.useGeminiVoice,
    autoPlayReply: settings.autoPlayReply,
    showFurigana: settings.showFurigana,
    showMeaningByDefault: settings.showMeaningByDefault,
    showPronunciationTips: settings.showPronunciationTips,
    echoBeforeReply: settings.echoBeforeReply,
    cameraLiveScanEnabled: settings.cameraLiveScanEnabled,
    unlockBonusLanguages: settings.unlockBonusLanguages,
    nativeLanguage: settings.nativeLanguage ?? 'en',
    enabledLanguages: Array.isArray(settings.enabledLanguages)
      ? dedupeLanguageCodes(settings.enabledLanguages)
      : [],
    ...(settings.levelCheckedAt && Object.keys(settings.levelCheckedAt).length > 0
      ? { levelCheckedAt: { ...settings.levelCheckedAt } }
      : {}),
    levels: { ...settings.levels },
    activeLanguage: settings.activeLanguage,
    ...(settingUpdatedAt ? { settingUpdatedAt } : {}),
    settingsUpdatedAt: effectiveUpdatedAt,
    updatedAt: effectiveUpdatedAt,
  };
}

/**
 * Merges synced cloud preferences into local settings using per-setting UTC ISO timestamps
 * so whichever device modified a setting most recently wins, while always preserving the local Gemini API key.
 */
export function applyRemoteSettings(
  local: AppSettings,
  remote: Partial<SyncableSettings> | null | undefined,
  nowMs: number = Date.now(),
): AppSettings {
  if (!remote) {
    return local;
  }

  const localFieldTs = sanitizeSettingUpdatedAt(local.settingUpdatedAt, nowMs) ?? {};
  const remoteFieldTs = sanitizeSettingUpdatedAt(remote.settingUpdatedAt, nowMs) ?? {};
  const hasLocalFieldMap = Object.keys(localFieldTs).length > 0;
  const hasRemoteFieldMap = Object.keys(remoteFieldTs).length > 0;
  const localFallbackTs =
    !hasLocalFieldMap && parseUtcMillis(local.settingsUpdatedAt, nowMs) !== null
      ? local.settingsUpdatedAt
      : undefined;
  const remoteFallbackTs =
    !hasRemoteFieldMap && parseUtcMillis(remote.settingsUpdatedAt, nowMs) !== null
      ? remote.settingsUpdatedAt
      : !hasRemoteFieldMap && parseUtcMillis(remote.updatedAt, nowMs) !== null
        ? remote.updatedAt
        : undefined;

  const mergedFieldTs: Partial<Record<SyncableSettingField, string>> = {};

  function resolveField<T>(
    field: SyncableSettingField,
    localVal: T,
    remoteVal: T | undefined,
    hasRemoteVal: boolean,
  ): T {
    const lTs = localFieldTs[field] ?? localFallbackTs;
    const rTs = remoteFieldTs[field] ?? remoteFallbackTs;
    if (!hasRemoteVal) {
      if (lTs) mergedFieldTs[field] = lTs;
      return localVal;
    }
    const useRemote = shouldPreferRemoteSetting(lTs, rTs, nowMs);
    const winnerTs = useRemote ? latestIso(rTs, lTs) : latestIso(lTs, rTs);
    if (winnerTs) {
      mergedFieldTs[field] = winnerTs;
    }
    return useRemote ? (remoteVal as T) : localVal;
  }

  const remoteEnabled = Array.isArray(remote.enabledLanguages)
    ? dedupeLanguageCodes(remote.enabledLanguages)
    : [];

  const chatModel = migrateChatModel(
    resolveField(
      'chatModel',
      local.chatModel,
      typeof remote.chatModel === 'string' && remote.chatModel ? remote.chatModel : undefined,
      typeof remote.chatModel === 'string' && remote.chatModel.length > 0,
    ),
  );
  const ttsModel = migrateTtsModel(
    resolveField(
      'ttsModel',
      local.ttsModel,
      typeof remote.ttsModel === 'string' && remote.ttsModel ? remote.ttsModel : undefined,
      typeof remote.ttsModel === 'string' && remote.ttsModel.length > 0,
    ),
  );
  const autoPlayReply = resolveField(
    'autoPlayReply',
    local.autoPlayReply,
    remote.autoPlayReply,
    typeof remote.autoPlayReply === 'boolean',
  );
  const showFurigana = resolveField(
    'showFurigana',
    local.showFurigana,
    remote.showFurigana,
    typeof remote.showFurigana === 'boolean',
  );
  const showMeaningByDefault = resolveField(
    'showMeaningByDefault',
    local.showMeaningByDefault,
    remote.showMeaningByDefault,
    typeof remote.showMeaningByDefault === 'boolean',
  );
  const showPronunciationTips = resolveField(
    'showPronunciationTips',
    local.showPronunciationTips,
    remote.showPronunciationTips,
    typeof remote.showPronunciationTips === 'boolean',
  );
  const echoBeforeReply = resolveField(
    'echoBeforeReply',
    local.echoBeforeReply,
    remote.echoBeforeReply,
    typeof remote.echoBeforeReply === 'boolean',
  );
  const cameraLiveScanEnabled = resolveField(
    'cameraLiveScanEnabled',
    local.cameraLiveScanEnabled,
    remote.cameraLiveScanEnabled,
    typeof remote.cameraLiveScanEnabled === 'boolean',
  );
  const unlockBonusLanguages = resolveField(
    'unlockBonusLanguages',
    local.unlockBonusLanguages,
    remote.unlockBonusLanguages,
    typeof remote.unlockBonusLanguages === 'boolean',
  );
  const nativeLanguage = resolveField(
    'nativeLanguage',
    local.nativeLanguage,
    remote.nativeLanguage,
    typeof remote.nativeLanguage === 'string' && remote.nativeLanguage.length > 0,
  );
  const enabledLanguages = resolveField(
    'enabledLanguages',
    local.enabledLanguages,
    remoteEnabled,
    remoteEnabled.length > 0,
  );
  const activeLanguage = resolveField(
    'activeLanguage',
    local.activeLanguage,
    remote.activeLanguage,
    typeof remote.activeLanguage === 'string' && remote.activeLanguage.length > 0,
  );

  const mergedOverallTs = latestIso(
    localFallbackTs,
    remoteFallbackTs,
    ...Object.values(mergedFieldTs),
  );

  return {
    ...local,
    chatModel,
    ttsModel,
    useGeminiVoice: true,
    autoPlayReply,
    showFurigana,
    showMeaningByDefault,
    showPronunciationTips,
    echoBeforeReply,
    cameraLiveScanEnabled,
    unlockBonusLanguages,
    nativeLanguage,
    enabledLanguages,
    levelCheckedAt: mergeLatestTimestampMap(local.levelCheckedAt, remote.levelCheckedAt),
    activeLanguage,
    levels: {
      ...local.levels,
      ...(remote.levels ?? {}),
    },
    ...(Object.keys(mergedFieldTs).length > 0 ? { settingUpdatedAt: mergedFieldTs } : {}),
    ...(mergedOverallTs ? { settingsUpdatedAt: mergedOverallTs } : {}),
    geminiApiKey: local.geminiApiKey,
  };
}

/**
 * Recursively strips `undefined` properties because Firestore rejects explicit `undefined` values.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as T;
  }
  if (value && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== undefined) {
        cleaned[key] = stripUndefinedDeep(entry);
      }
    }
    return cleaned as T;
  }
  return value;
}

function isLocalOnlyAudioUri(uri?: string): boolean {
  if (!uri) return false;
  return (
    uri.startsWith('file://') ||
    uri.startsWith('blob:') ||
    uri.startsWith('data:') ||
    uri.startsWith('/')
  );
}

/**
 * Prepares a conversation for Cloud Firestore storage by stripping device-local audio URIs
 * and any `undefined` properties.
 */
export function sanitizeConversationForCloud(
  conversation: PenpalConversation,
): PenpalConversation {
  const sanitizedMessages: TurnMessage[] = conversation.messages.map((msg) => {
    const next: TurnMessage = { ...msg };
    if (isLocalOnlyAudioUri(next.audioUri)) {
      delete next.audioUri;
    }
    return stripUndefinedDeep(next);
  });

  return stripUndefinedDeep({
    ...conversation,
    messages: sanitizedMessages,
  });
}

export function sanitizePhraseForCloud(phrase: SavedPhrase): SavedPhrase {
  return stripUndefinedDeep({ ...phrase });
}

export function isEmptyStarterConversation(conversation: PenpalConversation): boolean {
  return (
    conversation.messages.length <= 1 &&
    conversation.messages.every((msg) => msg.role === 'penpal')
  );
}

function preserveLocalAudioUris(
  winner: PenpalConversation,
  localCandidate?: PenpalConversation,
): PenpalConversation {
  if (!localCandidate) return winner;

  const localAudioByMsgId = new Map<string, string>();
  for (const msg of localCandidate.messages) {
    if (msg.audioUri) {
      localAudioByMsgId.set(msg.id, msg.audioUri);
    }
  }
  if (localAudioByMsgId.size === 0) {
    return winner;
  }

  return {
    ...winner,
    messages: winner.messages.map((msg) => {
      if (msg.audioUri) return msg;
      const localUri = localAudioByMsgId.get(msg.id);
      return localUri ? { ...msg, audioUri: localUri } : msg;
    }),
  };
}

/**
 * Merges local and remote conversations deterministically:
 * - Unions conversations by ID
 * - When both exist, keeps the one with more messages (or newer `updatedAt` on ties)
 *   while preserving local device `audioUri` references
 * - Avoids duplicating untouched empty starter conversations per language
 */
export function mergeConversations(
  local: PenpalConversation[],
  remote: PenpalConversation[],
): PenpalConversation[] {
  const byId = new Map<string, PenpalConversation>();
  const localById = new Map<string, PenpalConversation>();

  for (const conv of local) {
    localById.set(conv.id, conv);
    byId.set(conv.id, conv);
  }

  for (const remoteConv of remote) {
    const existing = byId.get(remoteConv.id);
    if (!existing) {
      byId.set(remoteConv.id, remoteConv);
      continue;
    }

    const remoteHasMoreMessages = remoteConv.messages.length > existing.messages.length;
    const sameLengthAndRemoteNewer =
      remoteConv.messages.length === existing.messages.length &&
      remoteConv.updatedAt.localeCompare(existing.updatedAt) > 0;

    if (remoteHasMoreMessages || sameLengthAndRemoteNewer) {
      byId.set(remoteConv.id, preserveLocalAudioUris(remoteConv, localById.get(remoteConv.id)));
    }
  }

  // Deduplicate untouched empty starter conversations per language.
  const all = Array.from(byId.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const languagesWithRealChats = new Set<LanguageCode>();
  for (const conv of all) {
    if (!isEmptyStarterConversation(conv)) {
      languagesWithRealChats.add(conv.language);
    }
  }

  const seenEmptyByLanguage = new Set<LanguageCode>();
  const deduped: PenpalConversation[] = [];
  for (const conv of all) {
    if (isEmptyStarterConversation(conv)) {
      // If we already have real chats or already kept one empty starter for this language, skip duplicates.
      if (languagesWithRealChats.has(conv.language) || seenEmptyByLanguage.has(conv.language)) {
        continue;
      }
      seenEmptyByLanguage.add(conv.language);
    }
    deduped.push(conv);
  }

  return deduped;
}

/**
 * Merges local and remote saved phrases deduplicating by `(language, normalized text)`.
 * Prefers the more recently practiced or created copy while preserving familiarity metadata.
 */
export function mergePhrases(local: SavedPhrase[], remote: SavedPhrase[]): SavedPhrase[] {
  const byKey = new Map<string, SavedPhrase>();

  const phraseRecency = (phrase: SavedPhrase): string =>
    phrase.lastPracticedAt && phrase.lastPracticedAt.localeCompare(phrase.createdAt) > 0
      ? phrase.lastPracticedAt
      : phrase.createdAt;

  const upsert = (phrase: SavedPhrase) => {
    const key = `${phrase.language}:${phrase.text.trim()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, phrase);
      return;
    }

    if (phraseRecency(phrase).localeCompare(phraseRecency(existing)) >= 0) {
      byKey.set(key, {
        ...existing,
        ...phrase,
        familiarity: phrase.familiarity ?? existing.familiarity,
        lastPracticedAt: phrase.lastPracticedAt ?? existing.lastPracticedAt,
      });
    } else if (!existing.familiarity && phrase.familiarity) {
      byKey.set(key, {
        ...existing,
        familiarity: phrase.familiarity,
        lastPracticedAt: existing.lastPracticedAt ?? phrase.lastPracticedAt,
      });
    }
  };

  for (const p of local) upsert(p);
  for (const p of remote) upsert(p);

  return Array.from(byKey.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Merges per-dialect flashcard/conjugation familiarity maps.
 * Ranks `'natural' > 'warming_up' > 'new'` so cloud merging never regresses learner mastery.
 */
export function mergeCardFamiliarity(
  local?: Record<string, PhraseFamiliarity>,
  remote?: Record<string, PhraseFamiliarity>,
): Record<string, PhraseFamiliarity> {
  const merged: Record<string, PhraseFamiliarity> = {};

  const apply = (source?: Record<string, PhraseFamiliarity>) => {
    if (!source) return;
    for (const [cardId, familiarity] of Object.entries(source)) {
      if (!isValidFamiliarity(familiarity)) continue;
      const existing = merged[cardId];
      if (!existing || FAMILIARITY_RANK[familiarity] > FAMILIARITY_RANK[existing]) {
        merged[cardId] = familiarity;
      }
    }
  };

  apply(local);
  apply(remote);

  return merged;
}

/**
 * Computes an isolated per-dialect progress summary suitable for display and Firestore persistence.
 * Ignores untouched empty starter conversations so inactive dialects show `conversationCount: 0`.
 */
export function buildDialectProgressSummary(
  language: LanguageCode,
  params: {
    level: ProficiencyLevel;
    levelCheckedAt?: string;
    conversations: PenpalConversation[];
    phrases: SavedPhrase[];
    cardFamiliarity?: Record<string, PhraseFamiliarity>;
    existingUpdatedAt?: string;
  },
): DialectProgress {
  const realConversations = params.conversations.filter(
    (conv) => conv.language === language && !isEmptyStarterConversation(conv),
  );
  const dialectPhrases = params.phrases.filter((phrase) => phrase.language === language);
  const naturalPhraseCount = dialectPhrases.filter(
    (phrase) => phrase.familiarity === 'natural',
  ).length;

  const activityTimestamps: (string | undefined)[] = [
    ...realConversations.map((conv) => conv.updatedAt),
    ...dialectPhrases.map((phrase) => phrase.lastPracticedAt ?? phrase.createdAt),
    params.levelCheckedAt,
  ];
  const lastPracticedAt = latestIso(...activityTimestamps);
  const cleanedCards = mergeCardFamiliarity(params.cardFamiliarity);

  const updatedAt =
    params.existingUpdatedAt !== undefined
      ? (latestIso(params.existingUpdatedAt, lastPracticedAt, params.levelCheckedAt) ??
        params.existingUpdatedAt)
      : (latestIso(lastPracticedAt, params.levelCheckedAt) ?? new Date().toISOString());

  return stripUndefinedDeep({
    language,
    level: params.level,
    ...(params.levelCheckedAt ? { levelCheckedAt: params.levelCheckedAt } : {}),
    ...(lastPracticedAt ? { lastPracticedAt } : {}),
    conversationCount: realConversations.length,
    phraseCount: dialectPhrases.length,
    naturalPhraseCount,
    ...(Object.keys(cleanedCards).length > 0 ? { cardFamiliarity: cleanedCards } : {}),
    updatedAt,
  });
}

/**
 * Deterministically merges local and remote `DialectProgress` documents for a single dialect:
 * - Keeps `level` from the copy with the newer `updatedAt`
 * - Keeps the latest `levelCheckedAt` and `lastPracticedAt`
 * - Merges `cardFamiliarity` without regressing mastery
 * - Keeps the max conversation, phrase, and natural-phrase counts
 */
export function mergeDialectProgress(
  local?: DialectProgress,
  remote?: DialectProgress,
): DialectProgress | undefined {
  if (!local && !remote) return undefined;

  if (local && !remote) {
    const cleanedCards = mergeCardFamiliarity(local.cardFamiliarity);
    return stripUndefinedDeep({
      ...local,
      ...(Object.keys(cleanedCards).length > 0
        ? { cardFamiliarity: cleanedCards }
        : { cardFamiliarity: undefined }),
    });
  }

  if (!local && remote) {
    const cleanedCards = mergeCardFamiliarity(remote.cardFamiliarity);
    return stripUndefinedDeep({
      ...remote,
      ...(Object.keys(cleanedCards).length > 0
        ? { cardFamiliarity: cleanedCards }
        : { cardFamiliarity: undefined }),
    });
  }

  const l = local!;
  const r = remote!;
  const remoteIsNewer = (r.updatedAt ?? '').localeCompare(l.updatedAt ?? '') > 0;
  const level = remoteIsNewer ? r.level : l.level;
  const updatedAt = latestIso(l.updatedAt, r.updatedAt) ?? (remoteIsNewer ? r.updatedAt : l.updatedAt);
  const levelCheckedAt = latestIso(l.levelCheckedAt, r.levelCheckedAt);
  const lastPracticedAt = latestIso(l.lastPracticedAt, r.lastPracticedAt);
  const mergedCards = mergeCardFamiliarity(l.cardFamiliarity, r.cardFamiliarity);

  return stripUndefinedDeep({
    language: l.language,
    level,
    ...(levelCheckedAt ? { levelCheckedAt } : {}),
    ...(lastPracticedAt ? { lastPracticedAt } : {}),
    conversationCount: Math.max(l.conversationCount ?? 0, r.conversationCount ?? 0),
    phraseCount: Math.max(l.phraseCount ?? 0, r.phraseCount ?? 0),
    naturalPhraseCount: Math.max(l.naturalPhraseCount ?? 0, r.naturalPhraseCount ?? 0),
    ...(Object.keys(mergedCards).length > 0 ? { cardFamiliarity: mergedCards } : {}),
    updatedAt,
  });
}

/**
 * Groups conversations by their `LanguageCode` without hardcoding any language list.
 */
export function groupConversationsByDialect(
  conversations: PenpalConversation[],
): Partial<Record<LanguageCode, PenpalConversation[]>> {
  const grouped: Partial<Record<LanguageCode, PenpalConversation[]>> = {};
  for (const conv of conversations) {
    const existing = grouped[conv.language];
    if (existing) {
      existing.push(conv);
    } else {
      grouped[conv.language] = [conv];
    }
  }
  return grouped;
}

/**
 * Groups saved phrases by their `LanguageCode` without hardcoding any language list.
 */
export function groupPhrasesByDialect(
  phrases: SavedPhrase[],
): Partial<Record<LanguageCode, SavedPhrase[]>> {
  const grouped: Partial<Record<LanguageCode, SavedPhrase[]>> = {};
  for (const phrase of phrases) {
    const existing = grouped[phrase.language];
    if (existing) {
      existing.push(phrase);
    } else {
      grouped[phrase.language] = [phrase];
    }
  }
  return grouped;
}
