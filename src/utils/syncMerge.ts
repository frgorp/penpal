import type {
  AppSettings,
  LanguageCode,
  PenpalConversation,
  SavedPhrase,
  TurnMessage,
} from '@/types/penpal';

export type SyncableSettings = Omit<AppSettings, 'geminiApiKey'> & {
  updatedAt?: string;
};

/**
 * Extracts user preferences safe to sync to Firestore.
 * Intentionally excludes `geminiApiKey` so private API keys stay local on each device.
 */
export function pickSyncableSettings(settings: AppSettings): SyncableSettings {
  return {
    chatModel: settings.chatModel,
    ttsModel: settings.ttsModel,
    useGeminiVoice: settings.useGeminiVoice,
    autoPlayReply: settings.autoPlayReply,
    showFurigana: settings.showFurigana,
    showMeaningByDefault: settings.showMeaningByDefault,
    showPronunciationTips: settings.showPronunciationTips,
    cameraLiveScanEnabled: settings.cameraLiveScanEnabled,
    unlockBonusLanguages: settings.unlockBonusLanguages,
    levels: { ...settings.levels },
    activeLanguage: settings.activeLanguage,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Merges synced cloud preferences into local settings while always keeping the local Gemini API key.
 */
export function applyRemoteSettings(
  local: AppSettings,
  remote: Partial<SyncableSettings> | null | undefined,
): AppSettings {
  if (!remote) {
    return local;
  }

  return {
    ...local,
    chatModel: typeof remote.chatModel === 'string' && remote.chatModel ? remote.chatModel : local.chatModel,
    ttsModel: typeof remote.ttsModel === 'string' && remote.ttsModel ? remote.ttsModel : local.ttsModel,
    useGeminiVoice:
      typeof remote.useGeminiVoice === 'boolean' ? remote.useGeminiVoice : local.useGeminiVoice,
    autoPlayReply:
      typeof remote.autoPlayReply === 'boolean' ? remote.autoPlayReply : local.autoPlayReply,
    showFurigana:
      typeof remote.showFurigana === 'boolean' ? remote.showFurigana : local.showFurigana,
    showMeaningByDefault:
      typeof remote.showMeaningByDefault === 'boolean'
        ? remote.showMeaningByDefault
        : local.showMeaningByDefault,
    showPronunciationTips:
      typeof remote.showPronunciationTips === 'boolean'
        ? remote.showPronunciationTips
        : local.showPronunciationTips,
    cameraLiveScanEnabled:
      typeof remote.cameraLiveScanEnabled === 'boolean'
        ? remote.cameraLiveScanEnabled
        : local.cameraLiveScanEnabled,
    unlockBonusLanguages:
      typeof remote.unlockBonusLanguages === 'boolean'
        ? remote.unlockBonusLanguages
        : local.unlockBonusLanguages,
    activeLanguage: remote.activeLanguage ?? local.activeLanguage,
    levels: {
      ...local.levels,
      ...(remote.levels ?? {}),
    },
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
