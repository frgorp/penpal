import type { NativeLanguageCode, ProficiencyLevel } from '@/types/penpal';

export type UiLocale = 'en' | 'zh-TW' | 'zh-CN' | 'ja' | 'fr' | 'ko' | 'es' | 'de';

export interface UiTranslations {
  tabs: {
    talk: string;
    practice: string;
    lens: string;
    journal: string;
    settings: string;
  };
  levels: Record<ProficiencyLevel, string>;
  common: {
    listen: string;
    slow: string;
    stop: string;
    hear: string;
    practice: string;
    save: string;
    saved: string;
    done: string;
    cancel: string;
    close: string;
    all: string;
    retry: string;
    send: string;
    you: string;
    active: string;
  };
  talk: {
    newLetter: string;
    echoFirst: string;
    accent: string;
    accentGuideTitle: string;
    accentGuideAimFor: string;
    accentGuideFoot: string;
    step1EchoLine: string;
    skipToReply: string;
    step2EchoNailed: string;
    apiKeyNeededTitle: string;
    apiKeyNeededBody: string;
    openSettings: string;
    loadSample: string;
    levelCheckStarter: string;
    listeningStatus: string;
    writingBackStatus: string;
    generatingVoiceStatus: string;
    holdOrTapToSpeak: string;
    tapToStop: string;
    typeMessagePlaceholder: string;
    sparks: string;
    askPenpal: string;
  };
  feedback: {
    echoBadge: string;
    replyBadge: string;
    drillingBadge: string;
    yours: string;
    target: string;
    compareAB: string;
    comparing: string;
    replayYours: string;
    heardEcho: string;
    heardYouSay: string;
    moreNatural: string;
    grammarNudge: string;
    accentHint: string;
    retryEcho: string;
    retryReply: string;
    backToFullReply: string;
    continueToReply: string;
    sendToPenpal: string;
    sayJustWord: string;
    sayJustPhrase: string;
    latestAttemptHeard: string;
  };
  turnCard: {
    peekMeaning: string;
    hideMeaning: string;
    naturally: string;
    soundMoreLocal: string;
    tryFeeling: string;
    keyPhrases: string;
    expressionsTitle: string;
    literally: string;
    everyday: string;
  };
  dropdown: {
    yourPenpals: string;
    managePenpals: string;
    checkMyLevel: string;
  };
  practice: {
    echo: string;
    cards: string;
    moments: string;
    recall: string;
    listen: string;
  };
  journal: {
    title: string;
    subtitle: string;
    letters: string;
    phrasebook: string;
    searchLetters: string;
    searchPhrases: string;
    newLetter: string;
    familiarityAll: string;
    familiarityNew: string;
    familiarityWarming: string;
    familiarityNatural: string;
    feelsNatural: string;
    sourceRecast: string;
    sourcePenpal: string;
    sourceSpoken: string;
    sourceCamera: string;
    sourcePractice: string;
    noLettersTitle: string;
    noPhrasesTitle: string;
    continueLetter: string;
  };
  camera: {
    title: string;
    snapMode: string;
    liveMode: string;
    sampleSigns: string;
    askInTalk: string;
  };
  settings: {
    title: string;
    subtitle: string;
    myLanguageTitle: string;
    myLanguageDesc: string;
    penpalsTitle: string;
    levelTitle: string;
    checkLevelBtn: string;
    voiceAudioTitle: string;
    learningAidsTitle: string;
    autoPlayReply: string;
    echoBeforeReply: string;
    showRuby: string;
    showMeaningByDefault: string;
    showAccentHints: string;
    cloudSyncTitle: string;
    signInGoogle: string;
    signOut: string;
    syncNow: string;
    geminiApiTitle: string;
    saveKey: string;
    aboutTitle: string;
    backAlleyBonus: string;
    unlocked: string;
    hidden: string;
  };
  speechBanner: {
    designingVoice: string;
    generatingVoice: string;
  };
}

const EN: UiTranslations = {
  tabs: {
    talk: 'Talk',
    practice: 'Practice',
    lens: 'Lens',
    journal: 'Journal',
    settings: 'Settings',
  },
  levels: {
    seedling: 'Seedling',
    growing: 'Growing',
    conversational: 'Conversational',
  },
  common: {
    listen: 'Listen',
    slow: 'Slow',
    stop: 'Stop',
    hear: 'Hear',
    practice: 'Practice',
    save: 'Save',
    saved: 'Saved',
    done: 'Done',
    cancel: 'Cancel',
    close: 'Close',
    all: 'All',
    retry: 'Try again',
    send: 'Send',
    you: 'You',
    active: 'Active',
  },
  talk: {
    newLetter: 'New',
    echoFirst: 'Echo 1st',
    accent: 'Accent',
    accentGuideTitle: '{city} · {language} accent cues',
    accentGuideAimFor: 'Mouth-feel & melody to aim for',
    accentGuideFoot:
      'Speak or echo any phrase — {name} listens for these cues and gives live accent hints you can A/B compare.',
    step1EchoLine: 'Step 1 of 2 · Echo {name}’s line above',
    skipToReply: 'Skip to reply',
    step2EchoNailed: 'Step 2 of 2 · Echo done! Now reply in your own words',
    apiKeyNeededTitle: 'Add your Gemini API key to talk live',
    apiKeyNeededBody:
      'Paste a free Gemini key in Settings, or load offline sample letters to explore first.',
    openSettings: 'Open Settings',
    loadSample: 'Load samples',
    levelCheckStarter: 'New here? Take a 1-min voice check-in with {name}',
    listeningStatus: '{name} is listening & writing down what you said...',
    writingBackStatus: '{name} is writing back...',
    generatingVoiceStatus: 'Generating {language} voice with Gemini...',
    holdOrTapToSpeak: 'Hold or tap to speak',
    tapToStop: 'Tap to stop',
    typeMessagePlaceholder: 'Type a message...',
    sparks: 'Sparks',
    askPenpal: 'Ask {name}',
  },
  feedback: {
    echoBadge: 'Step 1 of 2 · Echo feedback',
    replyBadge: 'Feedback on your reply',
    drillingBadge: 'Drilling · {label}',
    yours: 'Yours',
    target: 'Target',
    compareAB: 'Compare A → B',
    comparing: 'Comparing...',
    replayYours: 'Replay yours',
    heardEcho: 'Heard your echo',
    heardYouSay: 'Heard you say',
    moreNatural: 'More natural phrasing',
    grammarNudge: 'Tiny grammar nudge',
    accentHint: 'Accent hint',
    retryEcho: 'Retry echo',
    retryReply: 'Retry reply',
    backToFullReply: 'Back to full reply',
    continueToReply: 'Continue to reply',
    sendToPenpal: 'Send to {name}',
    sayJustWord: 'Say just this word',
    sayJustPhrase: 'Say just this phrase',
    latestAttemptHeard: 'Latest attempt heard',
  },
  turnCard: {
    peekMeaning: 'Peek meaning',
    hideMeaning: 'Hide meaning',
    naturally: 'Naturally',
    soundMoreLocal: 'Sound more local',
    tryFeeling: 'Try feeling',
    keyPhrases: 'Key phrases',
    expressionsTitle: 'Expressions & local flavor',
    literally: 'Literally',
    everyday: 'Everyday',
  },
  dropdown: {
    yourPenpals: 'Your Penpals',
    managePenpals: 'Manage penpals',
    checkMyLevel: '1-min voice check-in',
  },
  practice: {
    echo: 'Echo',
    cards: 'Cards',
    moments: 'Moments',
    recall: 'Recall',
    listen: 'Listen',
  },
  journal: {
    title: 'Journal',
    subtitle: 'Your letters & saved everyday phrases',
    letters: 'Letters',
    phrasebook: 'Phrasebook',
    searchLetters: 'Search letters...',
    searchPhrases: 'Search saved phrases...',
    newLetter: 'New letter',
    familiarityAll: 'All',
    familiarityNew: 'New',
    familiarityWarming: 'Warming up',
    familiarityNatural: 'Natural',
    feelsNatural: 'Feels natural',
    sourceRecast: 'Natural recast',
    sourcePenpal: 'From penpal',
    sourceSpoken: 'You said',
    sourceCamera: 'Spotted with Lens',
    sourcePractice: 'From practice',
    noLettersTitle: 'No letters here yet',
    noPhrasesTitle: 'No saved phrases yet',
    continueLetter: 'Continue letter',
  },
  camera: {
    title: 'Camera Lens',
    snapMode: 'Snap',
    liveMode: 'Live',
    sampleSigns: 'Sample signs',
    askInTalk: 'Ask {name} in Talk',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Personalize your penpals, voice & cloud sync',
    myLanguageTitle: 'My Language & App UI',
    myLanguageDesc: 'Controls the app interface language and all penpal explanations & tips.',
    penpalsTitle: 'Active Penpals',
    levelTitle: 'Conversation Level',
    checkLevelBtn: '1-min voice check-in',
    voiceAudioTitle: 'Voice & Audio',
    learningAidsTitle: 'Learning Aids',
    autoPlayReply: 'Auto-play penpal voice',
    echoBeforeReply: 'Echo before replying',
    showRuby: 'Show readings (Furigana / Pinyin / Jyutping)',
    showMeaningByDefault: 'Show meanings by default',
    showAccentHints: 'Show accent & mouth-feel hints',
    cloudSyncTitle: 'Cloud Sync',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign out',
    syncNow: 'Sync now',
    geminiApiTitle: 'Gemini API',
    saveKey: 'Save key',
    aboutTitle: 'About Penpal',
    backAlleyBonus: 'Back-Alley Bonus',
    unlocked: 'Unlocked',
    hidden: 'Hidden',
  },
  speechBanner: {
    designingVoice: 'Designing {name}’s voice with Gemini...',
    generatingVoice: 'Generating {name}’s voice with Gemini...',
  },
};

const ZH_TW: UiTranslations = {
  tabs: {
    talk: '對話',
    practice: '練習',
    lens: '鏡頭',
    journal: '筆記',
    settings: '設定',
  },
  levels: {
    seedling: '萌芽',
    growing: '成長',
    conversational: '流暢',
  },
  common: {
    listen: '聆聽',
    slow: '慢速',
    stop: '停止',
    hear: '試聽',
    practice: '練習',
    save: '收藏',
    saved: '已收藏',
    done: '完成',
    cancel: '取消',
    close: '關閉',
    all: '全部',
    retry: '再試一次',
    send: '送出',
    you: '你',
    active: '使用中',
  },
  talk: {
    newLetter: '新信件',
    echoFirst: '先跟讀',
    accent: '口音',
    accentGuideTitle: '{city} · {language} 口音提示',
    accentGuideAimFor: '發音口型與語調重點',
    accentGuideFoot:
      '開口說話或跟讀任一句——{name} 會留意這些細節，給你即時口音提示並可 A/B 對照。',
    step1EchoLine: '步驟 1/2 · 跟讀上方 {name} 的句子',
    skipToReply: '跳過直接回覆',
    step2EchoNailed: '步驟 2/2 · 跟讀完成！現在用自己的話回覆吧',
    apiKeyNeededTitle: '請加入 Gemini API 金鑰以開始語音對話',
    apiKeyNeededBody: '在「設定」貼上免費的 Gemini 金鑰，或先載入離線範例信件體驗。',
    openSettings: '前往設定',
    loadSample: '載入範例',
    levelCheckStarter: '剛開始嗎？和 {name} 做個 1 分鐘語音程度小測',
    listeningStatus: '{name} 正在聆聽並寫下你說的話…',
    writingBackStatus: '{name} 正在回信…',
    generatingVoiceStatus: '正在使用 Gemini 生成 {language} 語音…',
    holdOrTapToSpeak: '長按或點擊說話',
    tapToStop: '點擊停止',
    typeMessagePlaceholder: '輸入訊息…',
    sparks: '靈感',
    askPenpal: '問問 {name}',
  },
  feedback: {
    echoBadge: '步驟 1/2 · 跟讀回饋',
    replyBadge: '回覆語音回饋',
    drillingBadge: '單點練習 · {label}',
    yours: '你的錄音',
    target: '示範發音',
    compareAB: '對照 A → B',
    comparing: '對照播放中…',
    replayYours: '重聽你的錄音',
    heardEcho: '聽到的跟讀內容',
    heardYouSay: '聽到你說',
    moreNatural: '更道地的說法',
    grammarNudge: '語法小提醒',
    accentHint: '口音提示',
    retryEcho: '重試跟讀',
    retryReply: '重新錄製',
    backToFullReply: '返回完整回覆',
    continueToReply: '繼續回覆',
    sendToPenpal: '送給 {name}',
    sayJustWord: '只要唸這個詞',
    sayJustPhrase: '只要唸這句話',
    latestAttemptHeard: '剛剛聽到的發音',
  },
  turnCard: {
    peekMeaning: '偷看意思',
    hideMeaning: '隱藏意思',
    naturally: '更道地',
    soundMoreLocal: '更像在地人',
    tryFeeling: '試著感受',
    keyPhrases: '實用短語',
    expressionsTitle: '道地表達與文化風味',
    literally: '字面意思',
    everyday: '日常說法',
  },
  dropdown: {
    yourPenpals: '你的筆友',
    managePenpals: '管理筆友',
    checkMyLevel: '1 分鐘語音程度小測',
  },
  practice: {
    echo: '跟讀',
    cards: '字卡',
    moments: '情境',
    recall: '回想',
    listen: '聽力',
  },
  journal: {
    title: '筆記本',
    subtitle: '你的信件與收藏的日常短語',
    letters: '信件',
    phrasebook: '短語本',
    searchLetters: '搜尋信件…',
    searchPhrases: '搜尋收藏短語…',
    newLetter: '新信件',
    familiarityAll: '全部',
    familiarityNew: '全新',
    familiarityWarming: '熟悉中',
    familiarityNatural: '很自然',
    feelsNatural: '已很自然',
    sourceRecast: '道地改寫',
    sourcePenpal: '來自筆友',
    sourceSpoken: '你說過的話',
    sourceCamera: '鏡頭探索',
    sourcePractice: '來自練習',
    noLettersTitle: '還沒有信件',
    noPhrasesTitle: '還沒有收藏短語',
    continueLetter: '繼續這封信',
  },
  camera: {
    title: '實景鏡頭',
    snapMode: '拍照',
    liveMode: '即時',
    sampleSigns: '範例招牌',
    askInTalk: '在對話中問 {name}',
  },
  settings: {
    title: '設定',
    subtitle: '自訂你的筆友、語音與雲端同步',
    myLanguageTitle: '我的語言與介面文字',
    myLanguageDesc: '同時切換 App 介面文字，以及所有筆友的翻譯與教學提示語言。',
    penpalsTitle: '啟用中的筆友',
    levelTitle: '對話程度',
    checkLevelBtn: '1 分鐘語音程度小測',
    voiceAudioTitle: '語音與音訊',
    learningAidsTitle: '學習輔助',
    autoPlayReply: '自動播放筆友語音',
    echoBeforeReply: '回覆前先跟讀',
    showRuby: '顯示標音（假名 / 拼音 / 粵拼）',
    showMeaningByDefault: '預設顯示意思',
    showAccentHints: '顯示口音與發音提示',
    cloudSyncTitle: '雲端同步',
    signInGoogle: '使用 Google 登入',
    signOut: '登出',
    syncNow: '立即同步',
    geminiApiTitle: 'Gemini API',
    saveKey: '儲存金鑰',
    aboutTitle: '關於 Penpal',
    backAlleyBonus: '巷弄隱藏彩蛋',
    unlocked: '已解鎖',
    hidden: '隱藏中',
  },
  speechBanner: {
    designingVoice: '正在用 Gemini 設計 {name} 的聲音…',
    generatingVoice: '正在用 Gemini 生成 {name} 的語音…',
  },
};

const ZH_CN: UiTranslations = {
  tabs: {
    talk: '对话',
    practice: '练习',
    lens: '镜头',
    journal: '笔记',
    settings: '设置',
  },
  levels: {
    seedling: '萌芽',
    growing: '成长',
    conversational: '流畅',
  },
  common: {
    listen: '聆听',
    slow: '慢速',
    stop: '停止',
    hear: '试听',
    practice: '练习',
    save: '收藏',
    saved: '已收藏',
    done: '完成',
    cancel: '取消',
    close: '关闭',
    all: '全部',
    retry: '再试一次',
    send: '发送',
    you: '你',
    active: '当前',
  },
  talk: {
    newLetter: '新信件',
    echoFirst: '先跟读',
    accent: '口音',
    accentGuideTitle: '{city} · {language} 口音提示',
    accentGuideAimFor: '发音口型与语调重点',
    accentGuideFoot:
      '开口说话或跟读任意一句——{name} 会留意这些细节，给你实时口音提示并可 A/B 对照。',
    step1EchoLine: '步骤 1/2 · 跟读上方 {name} 的句子',
    skipToReply: '跳过直接回复',
    step2EchoNailed: '步骤 2/2 · 跟读完成！现在用自己的话回复吧',
    apiKeyNeededTitle: '请添加 Gemini API 密钥以开始语音对话',
    apiKeyNeededBody: '在“设置”粘贴免费的 Gemini 密钥，或先加载离线示例信件体验。',
    openSettings: '前往设置',
    loadSample: '加载示例',
    levelCheckStarter: '刚开始吗？和 {name} 做个 1 分钟语音水平小测',
    listeningStatus: '{name} 正在聆听并记下你说的话…',
    writingBackStatus: '{name} 正在回信…',
    generatingVoiceStatus: '正在使用 Gemini 生成 {language} 语音…',
    holdOrTapToSpeak: '长按或点击说话',
    tapToStop: '点击停止',
    typeMessagePlaceholder: '输入消息…',
    sparks: '灵感',
    askPenpal: '问问 {name}',
  },
  feedback: {
    echoBadge: '步骤 1/2 · 跟读反馈',
    replyBadge: '回复语音反馈',
    drillingBadge: '单点练习 · {label}',
    yours: '你的录音',
    target: '示范发音',
    compareAB: '对照 A → B',
    comparing: '对照播放中…',
    replayYours: '重听你的录音',
    heardEcho: '听到的跟读内容',
    heardYouSay: '听到你说',
    moreNatural: '更地道的说法',
    grammarNudge: '语法小提醒',
    accentHint: '口音提示',
    retryEcho: '重试跟读',
    retryReply: '重新录制',
    backToFullReply: '返回完整回复',
    continueToReply: '继续回复',
    sendToPenpal: '发给 {name}',
    sayJustWord: '只要念这个词',
    sayJustPhrase: '只要念这句话',
    latestAttemptHeard: '刚刚听到的发音',
  },
  turnCard: {
    peekMeaning: '偷看意思',
    hideMeaning: '隐藏意思',
    naturally: '更地道',
    soundMoreLocal: '更像本地人',
    tryFeeling: '试着感受',
    keyPhrases: '实用短语',
    expressionsTitle: '地道表达与当地风味',
    literally: '字面意思',
    everyday: '日常说法',
  },
  dropdown: {
    yourPenpals: '你的笔友',
    managePenpals: '管理笔友',
    checkMyLevel: '1 分钟语音水平小测',
  },
  practice: {
    echo: '跟读',
    cards: '词卡',
    moments: '情境',
    recall: '回想',
    listen: '听力',
  },
  journal: {
    title: '笔记本',
    subtitle: '你的信件与收藏的日常短语',
    letters: '信件',
    phrasebook: '短语本',
    searchLetters: '搜索信件…',
    searchPhrases: '搜索收藏短语…',
    newLetter: '新信件',
    familiarityAll: '全部',
    familiarityNew: '全新',
    familiarityWarming: '熟悉中',
    familiarityNatural: '很自然',
    feelsNatural: '已很自然',
    sourceRecast: '地道改写',
    sourcePenpal: '来自笔友',
    sourceSpoken: '你说过的话',
    sourceCamera: '镜头探索',
    sourcePractice: '来自练习',
    noLettersTitle: '还没有信件',
    noPhrasesTitle: '还没有收藏短语',
    continueLetter: '继续这封信',
  },
  camera: {
    title: '实景镜头',
    snapMode: '拍照',
    liveMode: '实时',
    sampleSigns: '示例招牌',
    askInTalk: '在对话中问 {name}',
  },
  settings: {
    title: '设置',
    subtitle: '自定义你的笔友、语音与云端同步',
    myLanguageTitle: '我的语言与界面文字',
    myLanguageDesc: '同时切换 App 界面文字，以及所有笔友的翻译与教学提示语言。',
    penpalsTitle: '启用中的笔友',
    levelTitle: '对话水平',
    checkLevelBtn: '1 分钟语音水平小测',
    voiceAudioTitle: '语音与音频',
    learningAidsTitle: '学习辅助',
    autoPlayReply: '自动播放笔友语音',
    echoBeforeReply: '回复前先跟读',
    showRuby: '显示注音（假名 / 拼音 / 粤拼）',
    showMeaningByDefault: '默认显示意思',
    showAccentHints: '显示口音与发音提示',
    cloudSyncTitle: '云端同步',
    signInGoogle: '使用 Google 登录',
    signOut: '退出登录',
    syncNow: '立即同步',
    geminiApiTitle: 'Gemini API',
    saveKey: '保存密钥',
    aboutTitle: '关于 Penpal',
    backAlleyBonus: '胡同隐藏彩蛋',
    unlocked: '已解锁',
    hidden: '隐藏中',
  },
  speechBanner: {
    designingVoice: '正在用 Gemini 设计 {name} 的声音…',
    generatingVoice: '正在用 Gemini 生成 {name} 的语音…',
  },
};

const JA: UiTranslations = {
  tabs: {
    talk: 'トーク',
    practice: '練習',
    lens: 'レンズ',
    journal: 'ノート',
    settings: '設定',
  },
  levels: {
    seedling: 'めばえ',
    growing: 'のびのび',
    conversational: '会話',
  },
  common: {
    listen: '聴く',
    slow: 'ゆっくり',
    stop: '停止',
    hear: '再生',
    practice: '練習',
    save: '保存',
    saved: '保存済み',
    done: '完了',
    cancel: 'キャンセル',
    close: '閉じる',
    all: 'すべて',
    retry: 'もう一度',
    send: '送信',
    you: 'あなた',
    active: '選択中',
  },
  talk: {
    newLetter: '新規',
    echoFirst: 'まず復唱',
    accent: 'なまり',
    accentGuideTitle: '{city}・{language} のアクセント指針',
    accentGuideAimFor: '口の形・リズムのコツ',
    accentGuideFoot:
      '話したり復唱したりすると、{name} がこれらの特徴を聞き取ってリアルタイムにヒントを出します。',
    step1EchoLine: 'ステップ 1/2・上の {name} のセリフを復唱しよう',
    skipToReply: '返信へスキップ',
    step2EchoNailed: 'ステップ 2/2・復唱OK！次は自分の言葉で返そう',
    apiKeyNeededTitle: 'ライブ会話には Gemini API キーが必要です',
    apiKeyNeededBody: '「設定」でキーを追加するか、オフラインのサンプル手紙で体験できます。',
    openSettings: '設定を開く',
    loadSample: 'サンプル読込',
    levelCheckStarter: 'はじめて？{name} と1分間の声レベルチェック',
    listeningStatus: '{name} があなたの声を聴き取っています…',
    writingBackStatus: '{name} が返事を書いています…',
    generatingVoiceStatus: 'Gemini で {language} の音声を生成中…',
    holdOrTapToSpeak: '長押しまたはタップで話す',
    tapToStop: 'タップで停止',
    typeMessagePlaceholder: 'メッセージを入力…',
    sparks: 'ヒント',
    askPenpal: '{name} に聞く',
  },
  feedback: {
    echoBadge: 'ステップ 1/2・復唱フィードバック',
    replyBadge: 'あなたの返事のフィードバック',
    drillingBadge: 'ピンポイント練習・{label}',
    yours: 'あなた',
    target: 'お手本',
    compareAB: '聴き比べ A → B',
    comparing: '聴き比べ中…',
    replayYours: '自分の声を再生',
    heardEcho: '聴き取った復唱',
    heardYouSay: '聴き取った内容',
    moreNatural: 'もっと自然な言い方',
    grammarNudge: 'ちょっとした文法ヒント',
    accentHint: 'アクセントのヒント',
    retryEcho: '復唱をやり直す',
    retryReply: '録音し直す',
    backToFullReply: '全体に戻る',
    continueToReply: '返信へ進む',
    sendToPenpal: '{name} に送る',
    sayJustWord: 'この単語だけ言ってみよう',
    sayJustPhrase: 'このフレーズだけ言ってみよう',
    latestAttemptHeard: '直前の聴き取り結果',
  },
  turnCard: {
    peekMeaning: '意味を見る',
    hideMeaning: '意味を隠す',
    naturally: '自然に言うと',
    soundMoreLocal: 'もっと地元っぽく',
    tryFeeling: '口の感覚',
    keyPhrases: 'キーフレーズ',
    expressionsTitle: '表現と地元のニュアンス',
    literally: '直訳',
    everyday: '日常表現',
  },
  dropdown: {
    yourPenpals: 'ペンパル一覧',
    managePenpals: 'ペンパルを管理',
    checkMyLevel: '1分間レベルチェック',
  },
  practice: {
    echo: '復唱',
    cards: 'カード',
    moments: 'シーン',
    recall: '思い出し',
    listen: '聴き取り',
  },
  journal: {
    title: 'ノート',
    subtitle: 'これまでの手紙と保存したフレーズ',
    letters: '手紙',
    phrasebook: 'フレーズ帳',
    searchLetters: '手紙を検索…',
    searchPhrases: 'フレーズを検索…',
    newLetter: '新しい手紙',
    familiarityAll: 'すべて',
    familiarityNew: '新規',
    familiarityWarming: '練習中',
    familiarityNatural: '自然',
    feelsNatural: '自然に言える',
    sourceRecast: '自然な言い換え',
    sourcePenpal: 'ペンパルから',
    sourceSpoken: 'あなたの発言',
    sourceCamera: 'レンズで発見',
    sourcePractice: '練習から',
    noLettersTitle: 'まだ手紙がありません',
    noPhrasesTitle: '保存したフレーズがありません',
    continueLetter: '続きを話す',
  },
  camera: {
    title: 'カメラレンズ',
    snapMode: '撮影',
    liveMode: 'ライブ',
    sampleSigns: 'サンプル看板',
    askInTalk: 'トークで {name} に聞く',
  },
  settings: {
    title: '設定',
    subtitle: 'ペンパル・音声・クラウド同期をカスタマイズ',
    myLanguageTitle: '表示言語と解説の言語',
    myLanguageDesc: 'アプリのUI言語と、ペンパルの翻訳・ヒントの言語を切り替えます。',
    penpalsTitle: '表示中のペンパル',
    levelTitle: '会話レベル',
    checkLevelBtn: '1分間レベルチェック',
    voiceAudioTitle: '音声とオーディオ',
    learningAidsTitle: '学習サポート',
    autoPlayReply: '返事の音声を自動再生',
    echoBeforeReply: '返信前にまず復唱',
    showRuby: '読み仮名を表示（ふりがな / ピンイン / 粤拼）',
    showMeaningByDefault: '最初から意味を表示',
    showAccentHints: 'アクセントと発音のヒントを表示',
    cloudSyncTitle: 'クラウド同期',
    signInGoogle: 'Google でログイン',
    signOut: 'ログアウト',
    syncNow: '今すぐ同期',
    geminiApiTitle: 'Gemini API',
    saveKey: 'キーを保存',
    aboutTitle: 'Penpal について',
    backAlleyBonus: '路地裏ボーナス',
    unlocked: '解放済み',
    hidden: '非表示',
  },
  speechBanner: {
    designingVoice: 'Gemini で {name} の声をデザイン中…',
    generatingVoice: 'Gemini で {name} の音声を生成中…',
  },
};

const FR: UiTranslations = {
  tabs: {
    talk: 'Parler',
    practice: 'Pratique',
    lens: 'Objectif',
    journal: 'Carnet',
    settings: 'Réglages',
  },
  levels: {
    seedling: 'Débutant',
    growing: 'En progrès',
    conversational: 'Fluide',
  },
  common: {
    listen: 'Écouter',
    slow: 'Lent',
    stop: 'Stop',
    hear: 'Écouter',
    practice: 'Pratiquer',
    save: 'Enregistrer',
    saved: 'Enregistré',
    done: 'Terminé',
    cancel: 'Annuler',
    close: 'Fermer',
    all: 'Tout',
    retry: 'Réessayer',
    send: 'Envoyer',
    you: 'Vous',
    active: 'Actif',
  },
  talk: {
    newLetter: 'Nouveau',
    echoFirst: 'Écho 1er',
    accent: 'Accent',
    accentGuideTitle: '{city} · Repères d’accent ({language})',
    accentGuideAimFor: 'Bouche, souffle et mélodie à viser',
    accentGuideFoot:
      'Parlez ou répétez une phrase — {name} écoute ces nuances et donne des conseils d’accent comparables en A/B.',
    step1EchoLine: 'Étape 1/2 · Répétez la phrase de {name} ci-dessus',
    skipToReply: 'Passer à la réponse',
    step2EchoNailed: 'Étape 2/2 · Écho réussi ! Répondez avec vos mots',
    apiKeyNeededTitle: 'Ajoutez votre clé API Gemini pour parler',
    apiKeyNeededBody:
      'Collez une clé Gemini dans les Réglages ou chargez des lettres d’exemple hors ligne.',
    openSettings: 'Ouvrir les réglages',
    loadSample: 'Charger des exemples',
    levelCheckStarter: 'Nouveau ici ? Bilan vocal de 1 min avec {name}',
    listeningStatus: '{name} écoute et transcrit ce que vous dites…',
    writingBackStatus: '{name} vous répond…',
    generatingVoiceStatus: 'Génération de la voix ({language}) avec Gemini…',
    holdOrTapToSpeak: 'Maintenir ou toucher pour parler',
    tapToStop: 'Toucher pour arrêter',
    typeMessagePlaceholder: 'Écrire un message…',
    sparks: 'Idées',
    askPenpal: 'Demander à {name}',
  },
  feedback: {
    echoBadge: 'Étape 1/2 · Retour d’écho',
    replyBadge: 'Retour sur votre réponse',
    drillingBadge: 'Exercice ciblé · {label}',
    yours: 'Votre voix',
    target: 'Modèle',
    compareAB: 'Comparer A → B',
    comparing: 'Comparaison…',
    replayYours: 'Réécouter',
    heardEcho: 'Écho entendu',
    heardYouSay: 'Ce qui a été entendu',
    moreNatural: 'Formulation plus naturelle',
    grammarNudge: 'Petit coup de pouce grammaire',
    accentHint: 'Conseil d’accent',
    retryEcho: 'Refaire l’écho',
    retryReply: 'Réessayer',
    backToFullReply: 'Retour à la réponse',
    continueToReply: 'Passer à la réponse',
    sendToPenpal: 'Envoyer à {name}',
    sayJustWord: 'Dites seulement ce mot',
    sayJustPhrase: 'Dites seulement cette phrase',
    latestAttemptHeard: 'Dernier essai entendu',
  },
  turnCard: {
    peekMeaning: 'Voir le sens',
    hideMeaning: 'Masquer le sens',
    naturally: 'Plus naturellement',
    soundMoreLocal: 'Plus local',
    tryFeeling: 'Essayez de sentir',
    keyPhrases: 'Expressions clés',
    expressionsTitle: 'Expressions et couleur locale',
    literally: 'Littéralement',
    everyday: 'Courant',
  },
  dropdown: {
    yourPenpals: 'Vos correspondants',
    managePenpals: 'Gérer les correspondants',
    checkMyLevel: 'Bilan vocal de 1 min',
  },
  practice: {
    echo: 'Écho',
    cards: 'Cartes',
    moments: 'Scènes',
    recall: 'Rappel',
    listen: 'Écoute',
  },
  journal: {
    title: 'Carnet',
    subtitle: 'Vos lettres et expressions enregistrées',
    letters: 'Lettres',
    phrasebook: 'Expressions',
    searchLetters: 'Chercher une lettre…',
    searchPhrases: 'Chercher une expression…',
    newLetter: 'Nouvelle lettre',
    familiarityAll: 'Tout',
    familiarityNew: 'Nouveau',
    familiarityWarming: 'En cours',
    familiarityNatural: 'Naturel',
    feelsNatural: 'Naturel',
    sourceRecast: 'Reformulation',
    sourcePenpal: 'Du correspondant',
    sourceSpoken: 'Dit par vous',
    sourceCamera: 'Vu avec Objectif',
    sourcePractice: 'De la pratique',
    noLettersTitle: 'Aucune lettre pour l’instant',
    noPhrasesTitle: 'Aucune expression enregistrée',
    continueLetter: 'Continuer la lettre',
  },
  camera: {
    title: 'Objectif Caméra',
    snapMode: 'Photo',
    liveMode: 'Direct',
    sampleSigns: 'Panneaux d’exemple',
    askInTalk: 'Demander à {name}',
  },
  settings: {
    title: 'Réglages',
    subtitle: 'Personnalisez vos correspondants, la voix et la synchro',
    myLanguageTitle: 'Ma langue et interface',
    myLanguageDesc: 'Définit la langue de l’interface et de toutes les explications.',
    penpalsTitle: 'Correspondants actifs',
    levelTitle: 'Niveau de conversation',
    checkLevelBtn: 'Bilan vocal de 1 min',
    voiceAudioTitle: 'Voix et audio',
    learningAidsTitle: 'Aides à l’apprentissage',
    autoPlayReply: 'Lecture auto de la réponse',
    echoBeforeReply: 'Répéter avant de répondre',
    showRuby: 'Afficher les lectures (Furigana / Pinyin / Jyutping)',
    showMeaningByDefault: 'Afficher le sens par défaut',
    showAccentHints: 'Afficher les conseils d’accent',
    cloudSyncTitle: 'Synchronisation Cloud',
    signInGoogle: 'Se connecter avec Google',
    signOut: 'Se déconnecter',
    syncNow: 'Synchroniser',
    geminiApiTitle: 'API Gemini',
    saveKey: 'Enregistrer la clé',
    aboutTitle: 'À propos de Penpal',
    backAlleyBonus: 'Bonus Coulisses',
    unlocked: 'Débloqué',
    hidden: 'Masqué',
  },
  speechBanner: {
    designingVoice: 'Création de la voix de {name} avec Gemini…',
    generatingVoice: 'Génération de la voix de {name} avec Gemini…',
  },
};

const KO: UiTranslations = {
  tabs: {
    talk: '대화',
    practice: '연습',
    lens: '렌즈',
    journal: '노트',
    settings: '설정',
  },
  levels: {
    seedling: '새싹',
    growing: '성장',
    conversational: '회화',
  },
  common: {
    listen: '듣기',
    slow: '천천히',
    stop: '중지',
    hear: '듣기',
    practice: '연습',
    save: '저장',
    saved: '저장됨',
    done: '완료',
    cancel: '취소',
    close: '닫기',
    all: '전체',
    retry: '다시 시도',
    send: '보내기',
    you: '나',
    active: '사용 중',
  },
  talk: {
    newLetter: '새 편지',
    echoFirst: '먼저 따라말하기',
    accent: '억양',
    accentGuideTitle: '{city} · {language} 억양 팁',
    accentGuideAimFor: '입 모양과 억양 포인트',
    accentGuideFoot:
      '말하거나 따라 읽으면 {name}가 이 포인트를 듣고 A/B 비교가 가능한 억양 팁을 알려줘요.',
    step1EchoLine: '1/2단계 · 위 {name}의 문장을 따라 말해 보세요',
    skipToReply: '건너뛰고 답하기',
    step2EchoNailed: '2/2단계 · 따라말하기 완료! 이제 내 말로 답해 보세요',
    apiKeyNeededTitle: '실시간 대화를 위해 Gemini API 키를 입력하세요',
    apiKeyNeededBody: '설정에서 무료 Gemini 키를 넣거나 오프라인 샘플 편지로 먼저 둘러보세요.',
    openSettings: '설정 열기',
    loadSample: '샘플 불러오기',
    levelCheckStarter: '처음이신가요? {name}와 1분 음성 레벨 체크',
    listeningStatus: '{name}가 듣고 받아 적고 있어요…',
    writingBackStatus: '{name}가 답장을 쓰고 있어요…',
    generatingVoiceStatus: 'Gemini로 {language} 음성을 생성 중…',
    holdOrTapToSpeak: '길게 누르거나 탭하여 말하기',
    tapToStop: '탭하여 중지',
    typeMessagePlaceholder: '메시지 입력…',
    sparks: '아이디어',
    askPenpal: '{name}에게 묻기',
  },
  feedback: {
    echoBadge: '1/2단계 · 따라말하기 피드백',
    replyBadge: '내 답변 피드백',
    drillingBadge: '집중 연습 · {label}',
    yours: '내 발음',
    target: '원어민',
    compareAB: '비교 A → B',
    comparing: '비교 재생 중…',
    replayYours: '내 녹음 듣기',
    heardEcho: '들린 따라말하기',
    heardYouSay: '들린 내용',
    moreNatural: '더 자연스러운 표현',
    grammarNudge: '가벼운 문법 팁',
    accentHint: '억양 힌트',
    retryEcho: '다시 따라말하기',
    retryReply: '다시 녹음',
    backToFullReply: '전체 답변으로',
    continueToReply: '답변하러 가기',
    sendToPenpal: '{name}에게 보내기',
    sayJustWord: '이 단어만 말해 보세요',
    sayJustPhrase: '이 구절만 말해 보세요',
    latestAttemptHeard: '방금 들린 발음',
  },
  turnCard: {
    peekMeaning: '뜻 보기',
    hideMeaning: '뜻 숨기기',
    naturally: '자연스럽게',
    soundMoreLocal: '더 현지인처럼',
    tryFeeling: '입 모양 감각',
    keyPhrases: '핵심 표현',
    expressionsTitle: '현지 표현 & 뉘앙스',
    literally: '직역',
    everyday: '일상 표현',
  },
  dropdown: {
    yourPenpals: '내 펜팔',
    managePenpals: '펜팔 관리',
    checkMyLevel: '1분 음성 레벨 체크',
  },
  practice: {
    echo: '따라말하기',
    cards: '카드',
    moments: '상황극',
    recall: '떠올리기',
    listen: '듣기',
  },
  journal: {
    title: '노트',
    subtitle: '주고받은 편지와 저장한 표현',
    letters: '편지',
    phrasebook: '표현장',
    searchLetters: '편지 검색…',
    searchPhrases: '저장한 표현 검색…',
    newLetter: '새 편지',
    familiarityAll: '전체',
    familiarityNew: '새 표현',
    familiarityWarming: '익히는 중',
    familiarityNatural: '자연스러움',
    feelsNatural: '자연스러움',
    sourceRecast: '자연스러운 다듬기',
    sourcePenpal: '펜팔에게서',
    sourceSpoken: '내가 한 말',
    sourceCamera: '렌즈로 발견',
    sourcePractice: '연습에서',
    noLettersTitle: '아직 편지가 없어요',
    noPhrasesTitle: '저장한 표현이 없어요',
    continueLetter: '대화 이어가기',
  },
  camera: {
    title: '카메라 렌즈',
    snapMode: '촬영',
    liveMode: '라이브',
    sampleSigns: '샘플 간판',
    askInTalk: '대화에서 {name}에게 묻기',
  },
  settings: {
    title: '설정',
    subtitle: '펜팔, 음성, 클라우드 동기화 설정',
    myLanguageTitle: '내 언어 및 앱 UI',
    myLanguageDesc: '앱 인터페이스 언어와 모든 펜팔 설명·팁 언어를 변경합니다.',
    penpalsTitle: '활성 펜팔',
    levelTitle: '대화 수준',
    checkLevelBtn: '1분 음성 레벨 체크',
    voiceAudioTitle: '음성 및 오디오',
    learningAidsTitle: '학습 도우미',
    autoPlayReply: '펜팔 음성 자동 재생',
    echoBeforeReply: '답하기 전에 따라말하기',
    showRuby: '읽기 표시 (후리가나 / 병음 / 월병)',
    showMeaningByDefault: '뜻 기본 표시',
    showAccentHints: '억양 및 발음 힌트 표시',
    cloudSyncTitle: '클라우드 동기화',
    signInGoogle: 'Google로 로그인',
    signOut: '로그아웃',
    syncNow: '지금 동기화',
    geminiApiTitle: 'Gemini API',
    saveKey: '키 저장',
    aboutTitle: 'Penpal 정보',
    backAlleyBonus: '골목길 보너스',
    unlocked: '해제됨',
    hidden: '숨김',
  },
  speechBanner: {
    designingVoice: 'Gemini로 {name}의 목소리를 디자인하는 중…',
    generatingVoice: 'Gemini로 {name}의 음성을 생성하는 중…',
  },
};

const ES: UiTranslations = {
  tabs: {
    talk: 'Hablar',
    practice: 'Práctica',
    lens: 'Lente',
    journal: 'Diario',
    settings: 'Ajustes',
  },
  levels: {
    seedling: 'Inicial',
    growing: 'Creciendo',
    conversational: 'Fluido',
  },
  common: {
    listen: 'Escuchar',
    slow: 'Lento',
    stop: 'Parar',
    hear: 'Oír',
    practice: 'Practicar',
    save: 'Guardar',
    saved: 'Guardado',
    done: 'Listo',
    cancel: 'Cancelar',
    close: 'Cerrar',
    all: 'Todo',
    retry: 'Reintentar',
    send: 'Enviar',
    you: 'Tú',
    active: 'Activo',
  },
  talk: {
    newLetter: 'Nueva',
    echoFirst: 'Eco 1.º',
    accent: 'Acento',
    accentGuideTitle: '{city} · Claves de acento ({language})',
    accentGuideAimFor: 'Boca, ritmo y melodía a buscar',
    accentGuideFoot:
      'Habla o repite cualquier frase: {name} escucha estos matices y te da pistas de acento comparables A/B.',
    step1EchoLine: 'Paso 1 de 2 · Repite la frase de {name} arriba',
    skipToReply: 'Saltar y responder',
    step2EchoNailed: 'Paso 2 de 2 · ¡Eco listo! Ahora responde con tus palabras',
    apiKeyNeededTitle: 'Añade tu clave de API Gemini para hablar',
    apiKeyNeededBody:
      'Pega una clave gratuita de Gemini en Ajustes o carga cartas de muestra sin conexión.',
    openSettings: 'Abrir Ajustes',
    loadSample: 'Cargar muestras',
    levelCheckStarter: '¿Primera vez? Prueba vocal de 1 min con {name}',
    listeningStatus: '{name} escucha y anota lo que dices…',
    writingBackStatus: '{name} está escribiendo…',
    generatingVoiceStatus: 'Generando voz ({language}) con Gemini…',
    holdOrTapToSpeak: 'Mantén o toca para hablar',
    tapToStop: 'Toca para detener',
    typeMessagePlaceholder: 'Escribe un mensaje…',
    sparks: 'Ideas',
    askPenpal: 'Preguntar a {name}',
  },
  feedback: {
    echoBadge: 'Paso 1 de 2 · Revisión del eco',
    replyBadge: 'Comentarios sobre tu respuesta',
    drillingBadge: 'Práctica · {label}',
    yours: 'Tu voz',
    target: 'Modelo',
    compareAB: 'Comparar A → B',
    comparing: 'Comparando…',
    replayYours: 'Repetir tu audio',
    heardEcho: 'Eco escuchado',
    heardYouSay: 'Lo que se escuchó',
    moreNatural: 'Forma más natural',
    grammarNudge: 'Pequeña pista de gramática',
    accentHint: 'Pista de acento',
    retryEcho: 'Repetir eco',
    retryReply: 'Reintentar',
    backToFullReply: 'Volver a la respuesta',
    continueToReply: 'Pasar a responder',
    sendToPenpal: 'Enviar a {name}',
    sayJustWord: 'Di solo esta palabra',
    sayJustPhrase: 'Di solo esta frase',
    latestAttemptHeard: 'Último intento escuchado',
  },
  turnCard: {
    peekMeaning: 'Ver significado',
    hideMeaning: 'Ocultar significado',
    naturally: 'Más natural',
    soundMoreLocal: 'Suena más local',
    tryFeeling: 'Intenta sentir',
    keyPhrases: 'Frases clave',
    expressionsTitle: 'Expresiones y sabor local',
    literally: 'Literalmente',
    everyday: 'Cotidiano',
  },
  dropdown: {
    yourPenpals: 'Tus amigos por carta',
    managePenpals: 'Gestionar amigos',
    checkMyLevel: 'Prueba vocal de 1 min',
  },
  practice: {
    echo: 'Eco',
    cards: 'Tarjetas',
    moments: 'Escenas',
    recall: 'Recuerdo',
    listen: 'Escucha',
  },
  journal: {
    title: 'Diario',
    subtitle: 'Tus cartas y frases cotidianas guardadas',
    letters: 'Cartas',
    phrasebook: 'Frases',
    searchLetters: 'Buscar cartas…',
    searchPhrases: 'Buscar frases guardadas…',
    newLetter: 'Nueva carta',
    familiarityAll: 'Todo',
    familiarityNew: 'Nuevo',
    familiarityWarming: 'En progreso',
    familiarityNatural: 'Natural',
    feelsNatural: 'Ya suena natural',
    sourceRecast: 'Reformulacion natural',
    sourcePenpal: 'De tu amigo',
    sourceSpoken: 'Dicho por ti',
    sourceCamera: 'Visto con Lente',
    sourcePractice: 'De práctica',
    noLettersTitle: 'Aún no hay cartas aquí',
    noPhrasesTitle: 'Aún no hay frases guardadas',
    continueLetter: 'Continuar carta',
  },
  camera: {
    title: 'Lente de Cámara',
    snapMode: 'Foto',
    liveMode: 'En vivo',
    sampleSigns: 'Carteles de ejemplo',
    askInTalk: 'Preguntar a {name}',
  },
  settings: {
    title: 'Ajustes',
    subtitle: 'Personaliza tus amigos, voz y sincronización',
    myLanguageTitle: 'Mi idioma e interfaz',
    myLanguageDesc: 'Cambia el idioma de la interfaz y de todas las explicaciones y pistas.',
    penpalsTitle: 'Amigos activos',
    levelTitle: 'Nivel de conversación',
    checkLevelBtn: 'Prueba vocal de 1 min',
    voiceAudioTitle: 'Voz y audio',
    learningAidsTitle: 'Ayudas de aprendizaje',
    autoPlayReply: 'Reproducir respuesta automáticamente',
    echoBeforeReply: 'Repetir antes de responder',
    showRuby: 'Mostrar lecturas (Furigana / Pinyin / Jyutping)',
    showMeaningByDefault: 'Mostrar significados por defecto',
    showAccentHints: 'Mostrar pistas de acento',
    cloudSyncTitle: 'Sincronización en la nube',
    signInGoogle: 'Iniciar sesión con Google',
    signOut: 'Cerrar sesión',
    syncNow: 'Sincronizar ahora',
    geminiApiTitle: 'API de Gemini',
    saveKey: 'Guardar clave',
    aboutTitle: 'Acerca de Penpal',
    backAlleyBonus: 'Bonus Secreto',
    unlocked: 'Desbloqueado',
    hidden: 'Oculto',
  },
  speechBanner: {
    designingVoice: 'Diseñando la voz de {name} con Gemini…',
    generatingVoice: 'Generando la voz de {name} con Gemini…',
  },
};

const DE: UiTranslations = {
  tabs: {
    talk: 'Sprechen',
    practice: 'Üben',
    lens: 'Linse',
    journal: 'Journal',
    settings: 'Optionen',
  },
  levels: {
    seedling: 'Einstieg',
    growing: 'Wachsend',
    conversational: 'Fließend',
  },
  common: {
    listen: 'Anhören',
    slow: 'Langsam',
    stop: 'Stopp',
    hear: 'Hören',
    practice: 'Üben',
    save: 'Merken',
    saved: 'Gemerkt',
    done: 'Fertig',
    cancel: 'Abbrechen',
    close: 'Schließen',
    all: 'Alle',
    retry: 'Nochmal',
    send: 'Senden',
    you: 'Du',
    active: 'Aktiv',
  },
  talk: {
    newLetter: 'Neu',
    echoFirst: 'Erst Echo',
    accent: 'Akzent',
    accentGuideTitle: '{city} · Akzent-Tipps ({language})',
    accentGuideAimFor: 'Mundgefühl & Sprachmelodie',
    accentGuideFoot:
      'Sprich oder sprich nach — {name} achtet auf diese Feinheiten und gibt dir direkte Akzent-Hinweise zum A/B-Vergleich.',
    step1EchoLine: 'Schritt 1/2 · Sprich {name}s Satz oben nach',
    skipToReply: 'Direkt antworten',
    step2EchoNailed: 'Schritt 2/2 · Echo geschafft! Antworte jetzt in eigenen Worten',
    apiKeyNeededTitle: 'Gemini-API-Schlüssel für Live-Gespräche hinzufügen',
    apiKeyNeededBody:
      'Füge in den Optionen einen kostenlosen Gemini-Schlüssel ein oder lade Offline-Beispiele.',
    openSettings: 'Optionen öffnen',
    loadSample: 'Beispiele laden',
    levelCheckStarter: 'Neu hier? 1-Minuten-Sprachcheck mit {name}',
    listeningStatus: '{name} hört zu und schreibt mit…',
    writingBackStatus: '{name} schreibt zurück…',
    generatingVoiceStatus: 'Erzeuge {language}-Stimme mit Gemini…',
    holdOrTapToSpeak: 'Halten oder tippen zum Sprechen',
    tapToStop: 'Zum Stoppen tippen',
    typeMessagePlaceholder: 'Nachricht schreiben…',
    sparks: 'Ideen',
    askPenpal: '{name} fragen',
  },
  feedback: {
    echoBadge: 'Schritt 1/2 · Echo-Feedback',
    replyBadge: 'Feedback zu deiner Antwort',
    drillingBadge: 'Fokus-Übung · {label}',
    yours: 'Deine Stimme',
    target: 'Vorbild',
    compareAB: 'Vergleich A → B',
    comparing: 'Vergleiche…',
    replayYours: 'Nochmal anhören',
    heardEcho: 'Gehörtes Echo',
    heardYouSay: 'Das wurde gehört',
    moreNatural: 'Natürlicher formuliert',
    grammarNudge: 'Kleiner Grammatik-Tipp',
    accentHint: 'Akzent-Hinweis',
    retryEcho: 'Echo wiederholen',
    retryReply: 'Nochmal aufnehmen',
    backToFullReply: 'Zurück zur Antwort',
    continueToReply: 'Weiter zur Antwort',
    sendToPenpal: 'An {name} senden',
    sayJustWord: 'Sprich nur dieses Wort',
    sayJustPhrase: 'Sprich nur diesen Satz',
    latestAttemptHeard: 'Zuletzt gehört',
  },
  turnCard: {
    peekMeaning: 'Bedeutung zeigen',
    hideMeaning: 'Bedeutung ausblenden',
    naturally: 'Natürlicher',
    soundMoreLocal: 'Klingt lokaler',
    tryFeeling: 'Spür mal nach',
    keyPhrases: 'Schlüsselphrasen',
    expressionsTitle: 'Redewendungen & Lokalkolorit',
    literally: 'Wörtlich',
    everyday: 'Alltäglich',
  },
  dropdown: {
    yourPenpals: 'Deine Brieffreunde',
    managePenpals: 'Brieffreunde verwalten',
    checkMyLevel: '1-Minuten-Sprachcheck',
  },
  practice: {
    echo: 'Echo',
    cards: 'Karten',
    moments: 'Szenen',
    recall: 'Abruf',
    listen: 'Hören',
  },
  journal: {
    title: 'Journal',
    subtitle: 'Deine Briefe & gemerkten Alltagsphrasen',
    letters: 'Briefe',
    phrasebook: 'Phrasen',
    searchLetters: 'Briefe durchsuchen…',
    searchPhrases: 'Gemerkte Phrasen suchen…',
    newLetter: 'Neuer Brief',
    familiarityAll: 'Alle',
    familiarityNew: 'Neu',
    familiarityWarming: 'Am Üben',
    familiarityNatural: 'Natürlich',
    feelsNatural: 'Klingt natürlich',
    sourceRecast: 'Natürliche Version',
    sourcePenpal: 'Vom Brieffreund',
    sourceSpoken: 'Von dir gesagt',
    sourceCamera: 'Mit Linse entdeckt',
    sourcePractice: 'Aus dem Üben',
    noLettersTitle: 'Noch keine Briefe hier',
    noPhrasesTitle: 'Noch keine Phrasen gemerkt',
    continueLetter: 'Brief fortsetzen',
  },
  camera: {
    title: 'Kamera-Linse',
    snapMode: 'Foto',
    liveMode: 'Live',
    sampleSigns: 'Beispielschilder',
    askInTalk: '{name} im Chat fragen',
  },
  settings: {
    title: 'Optionen',
    subtitle: 'Brieffreunde, Stimme & Cloud-Sync anpassen',
    myLanguageTitle: 'Meine Sprache & App-UI',
    myLanguageDesc: 'Legt die App-Oberfläche sowie alle Übersetzungen und Tipps fest.',
    penpalsTitle: 'Aktive Brieffreunde',
    levelTitle: 'Gesprächsniveau',
    checkLevelBtn: '1-Minuten-Sprachcheck',
    voiceAudioTitle: 'Stimme & Audio',
    learningAidsTitle: 'Lernhilfen',
    autoPlayReply: 'Antwort automatisch vorlesen',
    echoBeforeReply: 'Vor dem Antworten nachsprechen',
    showRuby: 'Lesehilfen zeigen (Furigana / Pinyin / Jyutping)',
    showMeaningByDefault: 'Bedeutung immer anzeigen',
    showAccentHints: 'Akzent- & Mundgefühl-Tipps zeigen',
    cloudSyncTitle: 'Cloud-Synchronisierung',
    signInGoogle: 'Mit Google anmelden',
    signOut: 'Abmelden',
    syncNow: 'Jetzt synchronisieren',
    geminiApiTitle: 'Gemini API',
    saveKey: 'Schlüssel speichern',
    aboutTitle: 'Über Penpal',
    backAlleyBonus: 'Hinterhof-Bonus',
    unlocked: 'Freigeschaltet',
    hidden: 'Versteckt',
  },
  speechBanner: {
    designingVoice: 'Entwerfe {name}s Stimme mit Gemini…',
    generatingVoice: 'Erzeuge {name}s Stimme mit Gemini…',
  },
};

export const UI_TRANSLATIONS: Record<UiLocale, UiTranslations> = {
  en: EN,
  'zh-TW': ZH_TW,
  'zh-CN': ZH_CN,
  ja: JA,
  fr: FR,
  ko: KO,
  es: ES,
  de: DE,
};

/**
 * Resolves a learner's `NativeLanguageCode` to its written UI locale.
 * Spoken dialects share their written script (e.g. `yue` -> `zh-TW` Traditional Chinese).
 */
export function resolveUiLocale(nativeLanguage: NativeLanguageCode = 'en'): UiLocale {
  if (nativeLanguage === 'yue') {
    return 'zh-TW';
  }
  if (Object.prototype.hasOwnProperty.call(UI_TRANSLATIONS, nativeLanguage)) {
    return nativeLanguage as UiLocale;
  }
  return 'en';
}

export function getTranslations(nativeLanguage: NativeLanguageCode = 'en'): UiTranslations {
  return UI_TRANSLATIONS[resolveUiLocale(nativeLanguage)];
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`,
  );
}
