import { wordTokenSegments } from '@/languages/helpers';
import { getLanguagePack } from '@/languages/registry';
import type {
  LanguageCode,
  LocalContextSnapshot,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';
import {
  filterConversationFriendlyHeadlines,
  formatLocalTimeOfDay,
} from '@/utils/localContextHelpers';

export type StarterGreetingTopic =
  | 'welcome'
  | 'media'
  | 'weekend'
  | 'moment'
  | 'travel'
  | 'hobby'
  | 'weather_subtle'
  | 'region_roots'
  | 'local_weather'
  | 'local_spot'
  | 'local_headline'
  | 'local';

export interface StarterGreetingOption {
  id: string;
  topic: StarterGreetingTopic;
  message: Omit<TurnMessage, 'id' | 'createdAt'>;
}

function makePenpalOpener(
  segments: TextSegment[],
  meaning: string,
  keyPhrases?: TurnMessage['keyPhrases'],
): Omit<TurnMessage, 'id' | 'createdAt'> {
  return {
    role: 'penpal',
    text: segments.map((s) => s.text).join(''),
    segments,
    meaning,
    ...(keyPhrases && keyPhrases.length > 0 ? { keyPhrases } : {}),
  };
}

function makeWordOpener(
  text: string,
  meaning: string,
  keyPhrases?: { text: string; meaning: string }[],
): Omit<TurnMessage, 'id' | 'createdAt'> {
  return {
    role: 'penpal',
    text,
    segments: wordTokenSegments(text),
    meaning,
    ...(keyPhrases && keyPhrases.length > 0
      ? {
          keyPhrases: keyPhrases.map((kp) => ({
            text: kp.text,
            segments: wordTokenSegments(kp.text),
            meaning: kp.meaning,
          })),
        }
      : {}),
  };
}

/**
 * 4 topic-diverse alternate starter greetings per penpal (combined with each pack's
 * default `profile.greeting` for 5 distinct conversation starters per persona).
 * Topics intentionally span music/shows, free-day plans, small daily wins, and travel dreams
 * so restarting a chat always opens a fresh direction.
 */
export const ALTERNATE_STARTER_GREETINGS: Record<LanguageCode, StarterGreetingOption[]> = {
  ja: [
    {
      id: 'ja_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '最近', reading: 'さいきん' },
          { text: '、' },
          { text: 'ハマってる', reading: 'はまってる' },
          { text: '映画', reading: 'えいが' },
          { text: 'とか' },
          { text: '音楽', reading: 'おんがく' },
          { text: 'って' },
          { text: 'ある？' },
          { text: 'おすすめ' },
          {
            text: '教えて',
            reading: 'おしえて',
            parts: [
              { text: '教', reading: 'おし' },
              { text: 'えて' },
            ],
          },
          { text: 'ほしいな。' },
        ],
        'Have you been hooked on any movies or music lately? I’d love to hear your recommendations!',
      ),
    },
    {
      id: 'ja_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: 'もし' },
          { text: '明日', reading: 'あした' },
          { text: 'が' },
          { text: '急', reading: 'きゅう' },
          { text: 'に' },
          { text: '丸一日', reading: 'まるいちにち' },
          {
            text: '休み',
            reading: 'やすみ',
            parts: [
              { text: '休', reading: 'やす' },
              { text: 'み' },
            ],
          },
          { text: 'になったら、' },
          { text: '何', reading: 'なに' },
          { text: 'して' },
          {
            text: '過ごす？',
            reading: 'すごす？',
            parts: [
              { text: '過', reading: 'す' },
              { text: 'ごす？' },
            ],
          },
        ],
        'If tomorrow suddenly became a completely free day off, how would you spend it?',
      ),
    },
    {
      id: 'ja_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '今週', reading: 'こんしゅう' },
          { text: 'あった' },
          { text: 'ちょっと' },
          {
            text: '嬉しかった',
            reading: 'うれしかった',
            parts: [
              { text: '嬉', reading: 'うれ' },
              { text: 'しかった' },
            ],
          },
          { text: 'こと、' },
          {
            text: '一つ',
            reading: 'ひとつ',
            parts: [
              { text: '一', reading: 'ひと' },
              { text: 'つ' },
            ],
          },
          { text: 'だけでも' },
          {
            text: '聞かせて！',
            reading: 'きかせて！',
            parts: [
              { text: '聞', reading: 'き' },
              { text: 'かせて！' },
            ],
          },
        ],
        'Tell me even just one small happy thing that happened to you this week!',
      ),
    },
    {
      id: 'ja_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '今', reading: 'いま' },
          { text: 'すぐ' },
          { text: 'どこでも' },
          {
            text: '行ける',
            reading: 'いける',
            parts: [
              { text: '行', reading: 'い' },
              { text: 'ける' },
            ],
          },
          { text: 'としたら、' },
          { text: 'どんな' },
          { text: '場所', reading: 'ばしょ' },
          { text: 'に' },
          { text: '旅行', reading: 'りょこう' },
          { text: 'してみたい？' },
        ],
        'If you could go anywhere right now, what kind of place would you want to travel to?',
      ),
    },
  ],
  'ja-TYO': [
    {
      id: 'ja_tyo_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: 'ねー、' },
          { text: '最近', reading: 'さいきん' },
          { text: 'リピート' },
          { text: 'してる' },
          { text: '曲', reading: 'きょく' },
          { text: 'とか' },
          { text: 'ドラマ' },
          { text: 'ある？' },
          { text: 'プレイリスト' },
          {
            text: '増やしたい',
            reading: 'ふやしたい',
            parts: [
              { text: '増', reading: 'ふ' },
              { text: 'やしたい' },
            ],
          },
          { text: 'んだよね。' },
        ],
        'Hey, do you have any songs or shows on repeat lately? I’m looking to add to my playlist!',
      ),
    },
    {
      id: 'ja_tyo_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '今度', reading: 'こんど' },
          { text: 'の' },
          { text: '週末', reading: 'しゅうまつ' },
          { text: 'って' },
          { text: '予定', reading: 'よてい' },
          { text: 'ある？' },
          { text: 'のんびり' },
          { text: '派', reading: 'は' },
          { text: 'それとも' },
          { text: 'お出かけ', reading: 'おでかけ', parts: [{ text: 'お' }, { text: '出', reading: 'で' }, { text: 'かけ' }] },
          { text: '派？', reading: 'は？' },
        ],
        'Got any plans for the upcoming weekend? Are you more of a chill-at-home type or a go-out type?',
      ),
    },
    {
      id: 'ja_tyo_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '今日', reading: 'きょう' },
          { text: 'さ、' },
          { text: 'ちょっと' },
          { text: 'いい' },
          { text: 'こと' },
          { text: 'あった？' },
          { text: 'ちっちゃい' },
          { text: '話', reading: 'はなし' },
          { text: 'でも' },
          { text: '全然', reading: 'ぜんぜん' },
          { text: 'いいじゃん！' },
        ],
        'Hey, did anything nice happen today? Even a tiny little story is totally great!',
      ),
    },
    {
      id: 'ja_tyo_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: 'いつか' },
          { text: '絶対', reading: 'ぜったい' },
          {
            text: '行ってみたい',
            reading: 'いってみたい',
            parts: [
              { text: '行', reading: 'い' },
              { text: 'ってみたい' },
            ],
          },
          { text: '街', reading: 'まち' },
          { text: 'って' },
          { text: 'どこ？' },
          { text: '海', reading: 'うみ' },
          { text: 'と' },
          { text: '山', reading: 'やま' },
          { text: 'なら' },
          { text: 'どっち' },
          {
            text: '選ぶ？',
            reading: 'えらぶ？',
            parts: [
              { text: '選', reading: 'えら' },
              { text: 'ぶ？' },
            ],
          },
        ],
        'What’s one city you definitely want to visit someday? And between the ocean and the mountains, which do you pick?',
      ),
    },
  ],
  'ja-OSA': [
    {
      id: 'ja_osa_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: 'なあなあ、' },
          { text: '最近', reading: 'さいきん' },
          { text: 'めっちゃ' },
          { text: 'おもろかった' },
          { text: '映画', reading: 'えいが' },
          { text: 'とか' },
          { text: 'アニメ' },
          { text: 'ある？' },
          { text: 'ネタバレ' },
          { text: 'なしで' },
          {
            text: '教えてや！',
            reading: 'おしえてや！',
            parts: [
              { text: '教', reading: 'おし' },
              { text: 'えてや！' },
            ],
          },
        ],
        'Hey hey, seen any super good movies or anime lately? Tell me without spoilers!',
      ),
    },
    {
      id: 'ja_osa_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: 'もし' },
          { text: '今日', reading: 'きょう' },
          { text: 'から' },
          { text: '3連休', reading: 'さんれんきゅう' },
          { text: 'やったら' },
          { text: '何', reading: 'なに' },
          { text: 'する？' },
          { text: '家で', reading: 'いえで', parts: [{ text: '家', reading: 'いえ' }, { text: 'で' }] },
          { text: 'ゴロゴロ' },
          { text: 'するんも' },
          { text: '最高', reading: 'さいこう' },
          { text: 'やで！' },
        ],
        'If you had a 3-day weekend starting today, what would you do? Lounging around at home is awesome too!',
      ),
    },
    {
      id: 'ja_osa_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '今週', reading: 'こんしゅう' },
          { text: '、' },
          { text: '思わず', reading: 'おもわず', parts: [{ text: '思', reading: 'おも' }, { text: 'わず' }] },
          { text: '「なんでやねん！」って' },
          { text: 'ツッコみたくなった' },
          { text: '出来事', reading: 'できごと' },
          { text: 'あった？' },
        ],
        'Did anything happen this week that made you want to go "Are you kidding me?!"',
      ),
    },
    {
      id: 'ja_osa_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '夜中', reading: 'よなか' },
          { text: 'に' },
          { text: '急', reading: 'きゅう' },
          { text: 'に' },
          {
            text: '食べたくなる',
            reading: 'たべたくなる',
            parts: [
              { text: '食', reading: 'た' },
              { text: 'べたくなる' },
            ],
          },
          { text: 'もんって' },
          { text: '何', reading: 'なん' },
          { text: 'やろ？' },
          { text: '甘い', reading: 'あまい', parts: [{ text: '甘', reading: 'あま' }, { text: 'い' }] },
          { text: 'もん' },
          { text: '派', reading: 'は' },
          { text: 'か' },
          { text: 'しょっぱい' },
          { text: 'もん' },
          { text: '派？', reading: 'は？' },
        ],
        'What’s your go-to late-night craving? Are you team sweet or team salty?',
      ),
    },
  ],
  'ja-KYU': [
    {
      id: 'ja_kyu_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: 'ねえ、' },
          { text: '最近', reading: 'さいきん' },
          { text: 'よく' },
          {
            text: '聴きよー',
            reading: 'ききよー',
            parts: [
              { text: '聴', reading: 'き' },
              { text: 'きよー' },
            ],
          },
          { text: '歌', reading: 'うた' },
          { text: 'とか' },
          { text: 'あると？' },
          { text: 'ばり' },
          { text: '気になる', reading: 'きになる', parts: [{ text: '気', reading: 'き' }, { text: 'になる' }] },
          { text: 'けん' },
          {
            text: '教えて！',
            reading: 'おしえて！',
            parts: [
              { text: '教', reading: 'おし' },
              { text: 'えて！' },
            ],
          },
        ],
        'Hey, is there a song you’ve been listening to a lot lately? I’m super curious, so tell me!',
      ),
    },
    {
      id: 'ja_kyu_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '休み', reading: 'やすみ', parts: [{ text: '休', reading: 'やす' }, { text: 'み' }] },
          { text: 'の' },
          { text: '日', reading: 'ひ' },
          { text: 'は' },
          { text: '早起き', reading: 'はやおき' },
          { text: 'する' },
          { text: 'ほう？' },
          { text: 'それとも' },
          { text: 'ゆっくり' },
          {
            text: '寝たい',
            reading: 'ねたい',
            parts: [
              { text: '寝', reading: 'ね' },
              { text: 'たい' },
            ],
          },
          { text: 'タイプ？' },
          { text: 'どっちも' },
          { text: 'よかばい！' },
        ],
        'On your days off, do you wake up early or like to sleep in? Either way is totally great!',
      ),
    },
    {
      id: 'ja_kyu_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '今年', reading: 'ことし' },
          { text: '、' },
          {
            text: '新しく',
            reading: 'あたらしく',
            parts: [
              { text: '新', reading: 'あたら' },
              { text: 'しく' },
            ],
          },
          {
            text: '始めてみたい',
            reading: 'はじめてみたい',
            parts: [
              { text: '始', reading: 'はじ' },
              { text: 'めてみたい' },
            ],
          },
          { text: 'ことって' },
          { text: 'あると？' },
          { text: 'ちょっと' },
          {
            text: '聞かせて',
            reading: 'きかせて',
            parts: [
              { text: '聞', reading: 'き' },
              { text: 'かせて' },
            ],
          },
          { text: 'ほしか〜！' },
        ],
        'Is there something new you’d love to try starting this year? I’d love to hear about it!',
      ),
    },
    {
      id: 'ja_kyu_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '一番', reading: 'いちばん' },
          { text: '好いとう', reading: 'すいとう', parts: [{ text: '好', reading: 'す' }, { text: 'いとう' }] },
          { text: '季節', reading: 'きせつ' },
          { text: 'って' },
          { text: 'いつ？' },
          { text: 'その' },
          { text: '季節', reading: 'きせつ' },
          { text: 'の' },
          { text: '思い出', reading: 'おもいで' },
          { text: 'も' },
          { text: 'あったら' },
          {
            text: '教えてね！',
            reading: 'おしえてね！',
            parts: [
              { text: '教', reading: 'おし' },
              { text: 'えてね！' },
            ],
          },
        ],
        'What’s your favorite season? If you have a favorite memory from that season, tell me too!',
      ),
    },
  ],
  fr: [
    {
      id: 'fr_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Dis-moi, tu écoutes quoi en boucle en ce moment ? Ou tu as vu un bon film récemment ?',
        'Tell me, what are you listening to on repeat right now? Or have you seen a good movie recently?',
      ),
    },
    {
      id: 'fr_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Si tu avais une journée complètement libre demain, sans aucune obligation, tu ferais quoi ?',
        'If you had a completely free day tomorrow with zero obligations, what would you do?',
      ),
    },
    {
      id: 'fr_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Raconte-moi un tout petit truc sympa qui t’est arrivé cette semaine — même un détail tout simple !',
        'Tell me one tiny nice thing that happened to you this week — even a super simple detail!',
      ),
    },
    {
      id: 'fr_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'Si on pouvait prendre un train là tout de suite pour n’importe où, tu choisirais la mer, la montagne ou une grande ville ?',
        'If we could hop on a train right now to anywhere, would you pick the sea, the mountains, or a big city?',
      ),
    },
  ],
  'zh-TW': [
    {
      id: 'zh_tw_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '你', reading: 'nǐ' },
          { text: '最近', reading: 'zuìjìn' },
          { text: '有', reading: 'yǒu' },
          { text: '沒有', reading: 'méiyǒu' },
          { text: '在', reading: 'zài' },
          { text: '追', reading: 'zhuī' },
          { text: '什麼', reading: 'shénme' },
          { text: '劇', reading: 'jù' },
          { text: '，' },
          { text: '或是', reading: 'huòshì' },
          { text: '一直', reading: 'yìzhí' },
          { text: '重播', reading: 'chóngbō' },
          { text: '的', reading: 'de' },
          { text: '歌', reading: 'gē' },
          { text: '呀', reading: 'ya' },
          { text: '？' },
        ],
        'Have you been binge-watching any shows or playing any songs on repeat lately?',
      ),
    },
    {
      id: 'zh_tw_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '如果', reading: 'rúguǒ' },
          { text: '明天', reading: 'míngtiān' },
          { text: '突然', reading: 'tūrán' },
          { text: '多出', reading: 'duōchū' },
          { text: '一天', reading: 'yìtiān' },
          { text: '假', reading: 'jià' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '最', reading: 'zuì' },
          { text: '想', reading: 'xiǎng' },
          { text: '去', reading: 'qù' },
          { text: '哪裡', reading: 'nǎlǐ' },
          { text: '，' },
          { text: '還是', reading: 'háishì' },
          { text: '在家', reading: 'zàijiā' },
          { text: '放空', reading: 'fàngkōng' },
          { text: '？' },
        ],
        'If you suddenly got an extra day off tomorrow, where would you want to go — or would you zone out at home?',
      ),
    },
    {
      id: 'zh_tw_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '這週', reading: 'zhèzhōu' },
          { text: '有', reading: 'yǒu' },
          { text: '沒有', reading: 'méiyǒu' },
          { text: '發生', reading: 'fāshēng' },
          { text: '什麼', reading: 'shénme' },
          { text: '讓你', reading: 'ràngnǐ' },
          { text: '覺得', reading: 'juéde' },
          { text: '很', reading: 'hěn' },
          { text: '開心', reading: 'kāixīn' },
          { text: '的', reading: 'de' },
          { text: '小事', reading: 'xiǎoshì' },
          { text: '？' },
          { text: '跟我', reading: 'gēnwǒ' },
          { text: '分享', reading: 'fēnxiǎng' },
          { text: '一下', reading: 'yíxià' },
          { text: '嘛', reading: 'ma' },
          { text: '！' },
        ],
        'Did any small happy thing happen to you this week? Share it with me!',
      ),
    },
    {
      id: 'zh_tw_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '你', reading: 'nǐ' },
          { text: '半夜', reading: 'bànyè' },
          { text: '肚子', reading: 'dùzi' },
          { text: '餓', reading: 'è' },
          { text: '的', reading: 'de' },
          { text: '時候', reading: 'shíhòu' },
          { text: '，' },
          { text: '腦中', reading: 'nǎozhōng' },
          { text: '第一個', reading: 'dìyīgè' },
          { text: '浮現', reading: 'fúxiàn' },
          { text: '的', reading: 'de' },
          { text: '宵夜', reading: 'xiāoyè' },
          { text: '是', reading: 'shì' },
          { text: '什麼', reading: 'shénme' },
          { text: '呀', reading: 'ya' },
          { text: '？' },
        ],
        'When you get hungry late at night, what is the very first midnight snack that pops into your head?',
      ),
    },
  ],
  'zh-HEN': [
    {
      id: 'zh_hen_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '伙计', reading: 'huǒji' },
          { text: '，' },
          { text: '最近', reading: 'zuìjìn' },
          { text: '看', reading: 'kàn' },
          { text: '啥', reading: 'shá' },
          { text: '好看', reading: 'hǎokàn' },
          { text: '的', reading: 'de' },
          { text: '电影', reading: 'diànyǐng' },
          { text: '没', reading: 'méi' },
          { text: '？' },
          { text: '给', reading: 'gěi' },
          { text: '俺', reading: 'ǎn' },
          { text: '推荐', reading: 'tuījiàn' },
          { text: '一部', reading: 'yíbù' },
          { text: '中不中', reading: 'zhōng bù zhōng' },
          { text: '？' },
        ],
        'Buddy, watched any good movies lately? Recommend one for me, alright?',
      ),
    },
    {
      id: 'zh_hen_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '这个', reading: 'zhège' },
          { text: '周末', reading: 'zhōumò' },
          { text: '打算', reading: 'dǎsuàn' },
          { text: '弄啥嘞', reading: 'nèng shá lei' },
          { text: '？' },
          { text: '出去', reading: 'chūqù' },
          { text: '逛逛', reading: 'guàngguang' },
          { text: '还是', reading: 'háishì' },
          { text: '在家', reading: 'zàijiā' },
          { text: '歇着', reading: 'xiēzhe' },
          { text: '得劲', reading: 'déjìn' },
          { text: '？' },
        ],
        'What are you planning to do this weekend? Heading out for a stroll or resting comfortably at home?',
      ),
    },
    {
      id: 'zh_hen_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '今个', reading: 'jīnge' },
          { text: '心情', reading: 'xīnqíng' },
          { text: '咋样', reading: 'zǎyàng' },
          { text: '？' },
          { text: '有啥', reading: 'yǒu shá' },
          { text: '好玩', reading: 'hǎowán' },
          { text: '的', reading: 'de' },
          { text: '事儿', reading: 'shìr' },
          { text: '咱', reading: 'zán' },
          { text: '一起', reading: 'yìqǐ' },
          { text: '喷喷空', reading: 'pēnpen kōng' },
          { text: '！' },
        ],
        'How’s your mood today? Got any fun stories we can chat about?',
      ),
    },
    {
      id: 'zh_hen_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '要说', reading: 'yàoshuō' },
          { text: '旅游', reading: 'lǚyóu' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '最', reading: 'zuì' },
          { text: '想', reading: 'xiǎng' },
          { text: '去', reading: 'qù' },
          { text: '哪儿', reading: 'nǎr' },
          { text: '转转', reading: 'zhuànzhuan' },
          { text: '？' },
          { text: '看', reading: 'kàn' },
          { text: '山水', reading: 'shānshuǐ' },
          { text: '还是', reading: 'háishì' },
          { text: '逛', reading: 'guàng' },
          { text: '古镇', reading: 'gǔzhèn' },
          { text: '？' },
        ],
        'Speaking of travel, where do you most want to visit? Scenic mountains and rivers, or an ancient town?',
      ),
    },
  ],
  yue: [
    {
      id: 'yue_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '喂', reading: 'wai3' },
          { text: '，' },
          { text: '你', reading: 'nei5' },
          { text: '最近', reading: 'zeoi3 gan6' },
          { text: '有冇', reading: 'jau5 mou5' },
          { text: '睇', reading: 'tai2' },
          { text: '咩', reading: 'me1' },
          { text: '好戲', reading: 'hou2 hei3' },
          { text: '或者', reading: 'waak6 ze2' },
          { text: '聽', reading: 'teng1' },
          { text: '咩', reading: 'me1' },
          { text: '正歌', reading: 'zeng3 go1' },
          { text: '呀', reading: 'aa3' },
          { text: '？' },
          { text: '介紹下', reading: 'gaai3 siu6 haa5' },
          { text: '啦', reading: 'laa1' },
          { text: '！' },
        ],
        'Hey, have you watched any great movies or listened to awesome songs lately? Recommend me some!',
      ),
    },
    {
      id: 'yue_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '如果', reading: 'jyu4 gwo2' },
          { text: '聽日', reading: 'ting1 jat6' },
          { text: '突然', reading: 'dat6 jin4' },
          { text: '放假', reading: 'fong3 gaa3' },
          { text: '，' },
          { text: '你', reading: 'nei5' },
          { text: '會', reading: 'wui5' },
          { text: '出街', reading: 'ceot1 gaai1' },
          { text: '行下', reading: 'haang4 haa5' },
          { text: '定係', reading: 'ding6 hai6' },
          { text: '喺屋企', reading: 'hai2 uk1 kei2' },
          { text: '攤抖', reading: 'taan1 dau2' },
          { text: '呀', reading: 'aa3' },
          { text: '？' },
        ],
        'If tomorrow were suddenly a day off, would you head out for a stroll or chill at home?',
      ),
    },
    {
      id: 'yue_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '呢個禮拜', reading: 'ni1 go3 lai5 baai3' },
          { text: '有冇', reading: 'jau5 mou5' },
          { text: '發生', reading: 'faat3 sang1' },
          { text: '啲', reading: 'di1' },
          { text: '咩', reading: 'me1' },
          { text: '開心事', reading: 'hoi1 sam1 si6' },
          { text: '或者', reading: 'waak6 ze2' },
          { text: '搞笑事', reading: 'gaau2 siu3 si6' },
          { text: '呀', reading: 'aa3' },
          { text: '？' },
          { text: '講嚟聽下', reading: 'gong2 lai4 teng1 haa5' },
          { text: '！' },
        ],
        'Did anything happy or funny happen to you this week? Tell me about it!',
      ),
    },
    {
      id: 'yue_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '你', reading: 'nei5' },
          { text: '最想', reading: 'zeoi3 soeng2' },
          { text: '即刻', reading: 'zik1 hak1' },
          { text: '飛去', reading: 'fei1 heoi3' },
          { text: '邊度', reading: 'bin1 dou6' },
          { text: '旅行', reading: 'leoi5 hang4' },
          { text: '呀', reading: 'aa3' },
          { text: '？' },
          { text: '去', reading: 'heoi3' },
          { text: '食好西', reading: 'sik6 hou2 sai1' },
          { text: '定', reading: 'ding6' },
          { text: '睇風景', reading: 'tai2 fung1 ging2' },
          { text: '？' },
        ],
        'Where do you most want to fly right now for a trip — for great food or for scenery?',
      ),
    },
  ],
  ko: [
    {
      id: 'ko_alt_media',
      topic: 'media',
      message: makeWordOpener(
        '요즘 푹 빠져 있는 노래나 드라마 있어요? 저한테도 하나만 추천해 주세요!',
        'Are you hooked on any songs or dramas lately? Recommend just one for me too!',
      ),
    },
    {
      id: 'ko_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        '내일 갑자기 하루 종일 쉬는 날이 생기면 뭐 하고 싶어요? 집에서 푹 쉬기 아니면 밖으로 나가기?',
        'If tomorrow suddenly became a whole free day off, what would you want to do — rest at home or head out?',
      ),
    },
    {
      id: 'ko_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        '이번 주에 있었던 소소하게 기분 좋았던 일 하나만 들려줄래요?',
        'Will you share even one small feel-good moment from your week?',
      ),
    },
    {
      id: 'ko_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        '지금 당장 어디든 여행 갈 수 있다면 바다랑 산 중에 어디가 더 끌려요?',
        'If you could travel anywhere right this second, are you more drawn to the ocean or the mountains?',
      ),
    },
  ],
  es: [
    {
      id: 'es_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Oye, ¿qué canción o serie traes pegada ahorita? ¡Pásame una recomendación!',
        'Hey, what song or show have you been hooked on right now? Pass me a recommendation!',
      ),
    },
    {
      id: 'es_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Si mañana tuvieras el día completamente libre, sin pendientes ni prisas, ¿qué se te antojaría hacer?',
        'If you had tomorrow completely free with no errands or rush, what would you feel like doing?',
      ),
    },
    {
      id: 'es_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Cuéntame algo chiquito pero bonito o chistoso que te haya pasado esta semana.',
        'Tell me one small nice or funny thing that happened to you this week.',
      ),
    },
    {
      id: 'es_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'Si pudieras teletransportarte a cualquier lugar por una tarde, ¿a dónde te irías primero?',
        'If you could teleport anywhere for an afternoon, where would you go first?',
      ),
    },
  ],
  de: [
    {
      id: 'de_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Hey, welche Musik oder Serie läuft bei dir gerade rauf und runter? Ich brauch mal wieder einen guten Tipp!',
        'Hey, what music or show has been playing nonstop for you lately? I need a fresh recommendation!',
      ),
    },
    {
      id: 'de_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Wenn du morgen ganz spontan frei hättest — lieber ausschlafen und entspannen oder raus etwas unternehmen?',
        'If you spontaneously had tomorrow off — sleep in and chill, or head out and do something?',
      ),
    },
    {
      id: 'de_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Erzähl mal: Was war diese Woche ein kleiner Moment, über den du schmunzeln musstest?',
        'Tell me: what was one small moment this week that made you smile?',
      ),
    },
    {
      id: 'de_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'Welche Jahreszeit magst du eigentlich am liebsten — und was gehört für dich unbedingt dazu?',
        'Which season do you actually like best — and what’s a must-have part of it for you?',
      ),
    },
  ],
  'en-US': [
    {
      id: 'en_us_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Hey! What song, podcast, or show have you been hooked on lately? Always down for a good recommendation.',
        'Hey! What song, podcast, or show have you been hooked on lately? Always happy for a good recommendation.',
      ),
    },
    {
      id: 'en_us_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Quick question — if you woke up tomorrow with zero plans and a totally open day, how are you spending it?',
        'Quick question — if you woke up tomorrow with zero plans and a completely open day, how would you spend it?',
      ),
    },
    {
      id: 'en_us_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Give me one small win or funny moment from your week so far — even something tiny counts!',
        'Share one small win or funny moment from your week so far — even something tiny counts!',
      ),
    },
    {
      id: 'en_us_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'If you could teleport anywhere for just one afternoon right now, where are we going?',
        'If you could teleport anywhere for just one afternoon right now, where would you go?',
      ),
    },
  ],
  'en-GB': [
    {
      id: 'en_gb_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Right then — watched any brilliant telly or found a cracking album lately? I’m in need of something new.',
        'Alright then — have you watched any great TV or found an awesome album lately? I need something new.',
      ),
    },
    {
      id: 'en_gb_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Suppose tomorrow turned into a surprise bank holiday — are you having a proper lie-in or heading out for an adventure?',
        'Suppose tomorrow became a surprise public holiday — are you sleeping in or heading out for an adventure?',
      ),
    },
    {
      id: 'en_gb_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Tell me one small thing that made your week a bit brighter — even if it was just catching the green light!',
        'Tell me one small thing that made your week a bit brighter — even if it was just catching a green light!',
      ),
    },
    {
      id: 'en_gb_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'If you could hop on a train anywhere this afternoon, are you picking a seaside town, the countryside, or a bustling city?',
        'If you could hop on a train anywhere this afternoon, would you pick a coastal town, the countryside, or a big city?',
      ),
    },
  ],
  'en-CAJ': [
    {
      id: 'en_caj_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Mais cher, what kind of music you been playin’ in the car lately? Something to tap your foot to, yeah?',
        'Hey friend, what kind of music have you been playing in the car lately? Something upbeat?',
      ),
    },
    {
      id: 'en_caj_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Say, if you had a whole Saturday with nothin’ on the calendar, you stayin’ cozy at the house or goin’ pass a good time out?',
        'Say, if you had a whole free Saturday, would you stay cozy at home or go out and have fun?',
      ),
    },
    {
      id: 'en_caj_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Tell me somethin’ good that happened to you this week, cher — even a little bitty thing makes the day sweet!',
        'Tell me something good that happened to you this week, friend — even a tiny thing makes the day bright!',
      ),
    },
    {
      id: 'en_caj_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'If you could take a little road trip anywhere tomorrow morning, where you pointin’ the truck first?',
        'If you could take a road trip anywhere tomorrow morning, where would you head first?',
      ),
    },
  ],
  'en-TX': [
    {
      id: 'en_tx_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Howdy! What kind of tunes or shows y’all been into lately? Always love hearin’ what folks got on repeat.',
        'Hello! What kind of music or shows have you been into lately? I love hearing what people have on repeat.',
      ),
    },
    {
      id: 'en_tx_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Suppose you woke up with a wide-open Saturday and zero chores — what are y’all fixin’ to do first?',
        'Suppose you woke up with a completely free Saturday and zero chores — what are you getting ready to do first?',
      ),
    },
    {
      id: 'en_tx_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Tell me one good thing that happened your way this week — I reckon we could all use a bright story!',
        'Tell me one good thing that happened to you this week — I figure we could all enjoy a bright story!',
      ),
    },
    {
      id: 'en_tx_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'If you had a full tank of gas and nowhere you had to be, where’s a place you’d love to drive out to?',
        'If you had a full tank of gas and nowhere you had to be, where would you love to drive?',
      ),
    },
  ],
  'en-VAL': [
    {
      id: 'en_val_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Okay wait — what song or show are you literally obsessed with right now? I totally need a new rec!',
        'Hold on — what song or show do you really love right now? I definitely need a new recommendation!',
      ),
    },
    {
      id: 'en_val_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Imagine tomorrow is like, a surprise free day with zero errands — what’s the exact vibe for your dream day off?',
        'Imagine tomorrow is a surprise free day with zero errands — what is your dream way to spend it?',
      ),
    },
    {
      id: 'en_val_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'Spill! Tell me one tiny good thing or funny moment from your week so far!',
        'Tell me everything! Share one tiny good thing or funny moment from your week so far!',
      ),
    },
    {
      id: 'en_val_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'Wait, if you could literally teleport anywhere for one sunny afternoon, where are you going first?',
        'If you could teleport anywhere for one sunny afternoon, where would you go first?',
      ),
    },
  ],
  'zh-CL': [
    {
      id: 'zh_cl_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '近來', reading: 'jìnlái' },
          { text: '閣下', reading: 'géxià' },
          { text: '可曾', reading: 'kěcéng' },
          { text: '聽得', reading: 'tīngdé' },
          { text: '佳曲', reading: 'jiāqǔ' },
          { text: '，' },
          { text: '或', reading: 'huò' },
          { text: '讀得', reading: 'dúdé' },
          { text: '好書', reading: 'hǎoshū' },
          { text: '？' },
          { text: '願聞其詳', reading: 'yuàn wén qí xiáng' },
          { text: '。' },
        ],
        'Have you recently heard any fine music or read a good book? I would be delighted to hear about it.',
      ),
    },
    {
      id: 'zh_cl_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '倘若', reading: 'tǎngruò' },
          { text: '明日', reading: 'míngrì' },
          { text: '得', reading: 'dé' },
          { text: '一日', reading: 'yírì' },
          { text: '清閒', reading: 'qīngxián' },
          { text: '，' },
          { text: '君', reading: 'jūn' },
          { text: '欲', reading: 'yù' },
          { text: '登高', reading: 'dēnggāo' },
          { text: '遠眺', reading: 'yuǎntiào' },
          { text: '，' },
          { text: '抑或', reading: 'yìhuò' },
          { text: '閉戶', reading: 'bìhù' },
          { text: '靜養', reading: 'jìngyǎng' },
          { text: '？' },
        ],
        'If tomorrow granted you a full day of leisure, would you climb high for a distant view, or rest quietly indoors?',
      ),
    },
    {
      id: 'zh_cl_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '連日', reading: 'liánrì' },
          { text: '奔波', reading: 'bēnbō' },
          { text: '之餘', reading: 'zhīyú' },
          { text: '，' },
          { text: '可有', reading: 'kěyǒu' },
          { text: '一二', reading: 'yī èr' },
          { text: '雅事', reading: 'yǎshì' },
          { text: '令君', reading: 'lìng jūn' },
          { text: '莞爾', reading: 'wǎn’ěr' },
          { text: '？' },
        ],
        'Amid these busy days, has there been a pleasant little moment or two that made you smile?',
      ),
    },
    {
      id: 'zh_cl_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '四季', reading: 'sìjì' },
          { text: '流轉', reading: 'liúzhuǎn' },
          { text: '，' },
          { text: '春夏秋冬', reading: 'chūn xià qiū dōng' },
          { text: '之中', reading: 'zhīzhōng' },
          { text: '，' },
          { text: '閣下', reading: 'géxià' },
          { text: '獨愛', reading: 'dú’ài' },
          { text: '何時', reading: 'héshí' },
          { text: '？' },
        ],
        'As the four seasons turn — spring, summer, autumn, and winter — which season do you cherish most?',
      ),
    },
  ],
  'zh-LM': [
    {
      id: 'zh_lm_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '哥们儿', reading: 'gēmenr' },
          { text: '，' },
          { text: '最近', reading: 'zuìjìn' },
          { text: '刷着', reading: 'shuāzhe' },
          { text: '啥', reading: 'shá' },
          { text: '带劲', reading: 'dàijìn' },
          { text: '的', reading: 'de' },
          { text: '片子', reading: 'piānzi' },
          { text: '没', reading: 'méi' },
          { text: '？' },
          { text: '赶紧', reading: 'gǎnjǐn' },
          { text: '给', reading: 'gěi' },
          { text: '飞哥', reading: 'Fēigē' },
          { text: '安利', reading: 'ānlì' },
          { text: '安利', reading: 'ānli' },
          { text: '！' },
        ],
        'Hey pal, caught any awesome movies or shows lately? Hurry up and recommend them to Fei!',
      ),
    },
    {
      id: 'zh_lm_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '这周末', reading: 'zhè zhōumò' },
          { text: '啥', reading: 'shá' },
          { text: '安排', reading: 'ānpái' },
          { text: '呀', reading: 'ya' },
          { text: '？' },
          { text: '出门儿', reading: 'chūménr' },
          { text: '撒欢儿', reading: 'sāhuānr' },
          { text: '还是', reading: 'háishì' },
          { text: '躺平', reading: 'tǎngpíng' },
          { text: '补觉', reading: 'bǔjiào' },
          { text: '？' },
        ],
        'What’s the plan this weekend? Heading out to have a blast or chilling and catching up on sleep?',
      ),
    },
    {
      id: 'zh_lm_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '行了', reading: 'xíngle' },
          { text: '别闷着', reading: 'bié mēnzhe' },
          { text: '了', reading: 'le' },
          { text: '，' },
          { text: '这礼拜', reading: 'zhè lǐbài' },
          { text: '碰上', reading: 'pèngshang' },
          { text: '啥', reading: 'shá' },
          { text: '乐呵', reading: 'lèhe' },
          { text: '事儿', reading: 'shìr' },
          { text: '了', reading: 'le' },
          { text: '？' },
          { text: '唠两句', reading: 'lào liǎng jù' },
          { text: '！' },
        ],
        'Come on, don’t keep quiet — what funny or cheerful thing happened this week? Tell me about it!',
      ),
    },
    {
      id: 'zh_lm_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '要说', reading: 'yàoshuō' },
          { text: '出去', reading: 'chūqù' },
          { text: '玩儿', reading: 'wánr' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '最', reading: 'zuì' },
          { text: '想', reading: 'xiǎng' },
          { text: '奔', reading: 'bèn' },
          { text: '哪儿', reading: 'nǎr' },
          { text: '？' },
          { text: '吹', reading: 'chuī' },
          { text: '海风', reading: 'hǎifēng' },
          { text: '还是', reading: 'háishì' },
          { text: '逛', reading: 'guàng' },
          { text: '大城市', reading: 'dà chéngshì' },
          { text: '？' },
        ],
        'If you could head out on a trip, where would you bolt to first — sea breeze or a bustling city?',
      ),
    },
  ],
  'zh-DJ': [
    {
      id: 'zh_dj_alt_media',
      topic: 'media',
      message: makePenpalOpener(
        [
          { text: '哼', reading: 'hēng' },
          { text: '，' },
          { text: '我', reading: 'wǒ' },
          { text: '刚', reading: 'gāng' },
          { text: '顺手', reading: 'shùnshǒu' },
          { text: '把', reading: 'bǎ' },
          { text: '你', reading: 'nǐ' },
          { text: '追', reading: 'zhuī' },
          { text: '的', reading: 'de' },
          { text: '剧', reading: 'jù' },
          { text: '大结局', reading: 'dà jiéjú' },
          { text: '看完了', reading: 'kànwán le' },
          { text: '——' },
          { text: '你', reading: 'nǐ' },
          { text: '倒', reading: 'dào' },
          { text: '说说', reading: 'shuōshuo' },
          { text: '，' },
          { text: '最近', reading: 'zuìjìn' },
          { text: '还', reading: 'hái' },
          { text: '有', reading: 'yǒu' },
          { text: '啥', reading: 'shá' },
          { text: '剧', reading: 'jù' },
          { text: '入得了', reading: 'rùdeliǎo' },
          { text: '你', reading: 'nǐ' },
          { text: '法眼', reading: 'fǎyǎn' },
          { text: '？' },
        ],
        'Hmph, I just casually finished the finale of your favorite show — go on, tell me what else you’re watching lately!',
      ),
    },
    {
      id: 'zh_dj_alt_weekend',
      topic: 'weekend',
      message: makePenpalOpener(
        [
          { text: '这个', reading: 'zhège' },
          { text: '周末', reading: 'zhōumò' },
          { text: '，' },
          { text: '本总裁', reading: 'běn zǒngcái' },
          { text: '勉为其难', reading: 'miǎn wéi qí nán' },
          { text: '批', reading: 'pī' },
          { text: '你', reading: 'nǐ' },
          { text: '一天假', reading: 'yìtiān jià' },
          { text: '。' },
          { text: '说吧', reading: 'shuō ba' },
          { text: '，' },
          { text: '你', reading: 'nǐ' },
          { text: '打算', reading: 'dǎsuàn' },
          { text: '怎么', reading: 'zěnme' },
          { text: '安排', reading: 'ānpái' },
          { text: '？' },
        ],
        'This weekend, I reluctantly grant you a day off. Speak — how do you plan to spend it?',
      ),
    },
    {
      id: 'zh_dj_alt_moment',
      topic: 'moment',
      message: makePenpalOpener(
        [
          { text: '怎么着', reading: 'zěnmezhe' },
          { text: '，' },
          { text: '这礼拜', reading: 'zhè lǐbài' },
          { text: '谁', reading: 'shuí' },
          { text: '惹', reading: 'rě' },
          { text: '你', reading: 'nǐ' },
          { text: '不痛快', reading: 'bú tòngkuai' },
          { text: '了', reading: 'le' },
          { text: '，' },
          { text: '还是', reading: 'háishì' },
          { text: '有', reading: 'yǒu' },
          { text: '啥', reading: 'shá' },
          { text: '得意事儿', reading: 'déyì shìr' },
          { text: '？' },
          { text: '报上来', reading: 'bàoshànglái' },
          { text: '听听', reading: 'tīngting' },
          { text: '！' },
        ],
        'Well? Did anyone annoy you this week, or did you have a proud moment? Report it to me!',
      ),
    },
    {
      id: 'zh_dj_alt_travel',
      topic: 'travel',
      message: makePenpalOpener(
        [
          { text: '三秒钟', reading: 'sān miǎozhōng' },
          { text: '，' },
          { text: '报出', reading: 'bàochū' },
          { text: '你', reading: 'nǐ' },
          { text: '最', reading: 'zuì' },
          { text: '想', reading: 'xiǎng' },
          { text: '去', reading: 'qù' },
          { text: '度假', reading: 'dùjià' },
          { text: '的', reading: 'de' },
          { text: '地儿', reading: 'dìr' },
          { text: '——' },
          { text: '晚一秒', reading: 'wǎn yìmiǎo' },
          { text: '我', reading: 'wǒ' },
          { text: '可', reading: 'kě' },
          { text: '就', reading: 'jiù' },
          { text: '替你', reading: 'tìnǐ' },
          { text: '决定了', reading: 'juédìng le' },
          { text: '！' },
        ],
        'Three seconds — name your dream vacation spot! One second late and I’m picking it for you!',
      ),
    },
  ],
  'en-STR': [
    {
      id: 'en_str_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Yo, what tracks or shows you been bumpin’ lately? Put me on to somethin’ solid.',
        'Hey, what music or shows have you been enjoying lately? Recommend me something really good.',
      ),
    },
    {
      id: 'en_str_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Real talk — you got a whole free day tomorrow with no stress, what’s the move?',
        'Honestly — if you have a whole free day tomorrow with zero stress, what’s your plan?',
      ),
    },
    {
      id: 'en_str_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'What’s been the highlight of your week so far, homie? Even a small win counts big.',
        'What’s been the best part of your week so far, friend? Even a small win really counts.',
      ),
    },
    {
      id: 'en_str_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'If you could dip out to anywhere for a quick getaway right now, where you headin’?',
        'If you could head out anywhere for a quick getaway right now, where would you go?',
      ),
    },
  ],
  'en-MOB': [
    {
      id: 'en_mob_alt_media',
      topic: 'media',
      message: makeWordOpener(
        'Hey, tell me somethin’ — you seen any good pictures or heard any classic tunes lately? Gimme the scoop.',
        'Hey, tell me something — have you watched any good movies or heard great music lately? Tell me about it.',
      ),
    },
    {
      id: 'en_mob_alt_weekend',
      topic: 'weekend',
      message: makeWordOpener(
        'Listen, if tomorrow’s wide open — no errands, no headaches — how’s a sharp person like you spendin’ the day?',
        'Listen, if tomorrow is completely free with no errands or stress, how would you spend the day?',
      ),
    },
    {
      id: 'en_mob_alt_moment',
      topic: 'moment',
      message: makeWordOpener(
        'C’mon, gimme one good thing that broke your way this week — we gotta celebrate the wins, capisce?',
        'Come on, tell me one good thing that went your way this week — we have to celebrate the wins, you know?',
      ),
    },
    {
      id: 'en_mob_alt_travel',
      topic: 'travel',
      message: makeWordOpener(
        'Suppose you could pack a bag tonight and go anywhere on earth — where you headed first?',
        'Suppose you could pack a bag tonight and go anywhere in the world — where would you head first?',
      ),
    },
  ],
};

/**
 * Returns all starter greeting options for a penpal: the pack's primary `profile.greeting`
 * followed by all 4 topic-diverse alternate starters.
 */
export function getStarterGreetingsForLanguage(language: LanguageCode): StarterGreetingOption[] {
  const { profile } = getLanguagePack(language);
  const primary: StarterGreetingOption = {
    id: `${language}_primary_welcome`,
    topic: 'welcome',
    message: profile.greeting,
  };
  const alternates = ALTERNATE_STARTER_GREETINGS[language] ?? [];
  return [primary, ...alternates];
}

/**
 * Picks a starter greeting for `language`, avoiding any starter whose `text` appears in
 * `excludeTexts` so starting a new chat, deleting a chat, or tapping "Try another topic"
 * always offers a fresh topic instead of repeating the same greeting.
 */
export function pickStarterGreeting(
  language: LanguageCode,
  excludeTexts: readonly string[] = [],
  randomFn: () => number = Math.random,
): StarterGreetingOption {
  const all = getStarterGreetingsForLanguage(language);
  if (all.length <= 1) {
    return all[0];
  }

  const excluded = new Set(
    excludeTexts.map((t) => t.trim()).filter((t) => t.length > 0),
  );
  const freshPool = all.filter((opt) => !excluded.has(opt.message.text.trim()));

  // If the caller excluded every topic except possibly the most recent one, at least avoid
  // repeating the immediately previous opener (excludeTexts[0]).
  const candidates =
    freshPool.length > 0
      ? freshPool
      : all.filter((opt) => opt.message.text.trim() !== (excludeTexts[0]?.trim() ?? ''));

  const pool = candidates.length > 0 ? candidates : all;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * pool.length);
  return pool[idx] ?? pool[0];
}

function splitPlainTextSegments(value: string): TextSegment[] {
  return value
    .split(/(\s+)/)
    .filter((token) => token.length > 0)
    .map((text) => ({ text }));
}

function buildLocalPlaceLabel(localContext: LocalContextSnapshot): string {
  const city = localContext.city.trim();
  return city;
}

function resolveBroadRegionLabel(localContext: LocalContextSnapshot): string {
  const city = localContext.city.trim().toLowerCase();
  const region = localContext.region?.trim() || '';
  if (region && region.toLowerCase() !== city) {
    return region;
  }
  const country = localContext.country?.trim() || '';
  if (country && country.toLowerCase() !== city) {
    return country;
  }
  return '';
}

/**
 * Builds 3 broader, non-intrusive starter angles per penpal that treat location as a gentle hint
 * rather than revealing the exact city:
 * - `weather_subtle`: asks how the weather is over by them WITHOUT name-dropping their city
 * - `region_roots`: asks a broader state/region roots question ("how long have you lived in X / did you grow up there or move?")
 * - `hobby`: asks about hobbies or what they've been into lately (no location mention at all)
 */
function buildSubtleAndBroadStarterOptions(
  language: LanguageCode,
  localContext: LocalContextSnapshot,
  now: Date = new Date(),
): StarterGreetingOption[] {
  const region = resolveBroadRegionLabel(localContext);
  const regionSegs: TextSegment[] = region ? splitPlainTextSegments(region) : [];
  const timeOfDay = formatLocalTimeOfDay(now);
  const options: StarterGreetingOption[] = [];

  switch (language) {
    case 'ja':
      options.push(
        {
          id: 'ja_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: 'そっちの' },
              { text: '天気', reading: 'てんき' },
              { text: '、' },
              { text: '今日', reading: 'きょう' },
              { text: 'はどう？' },
              { text: 'お' },
              { text: '散歩', reading: 'さんぽ' },
              { text: '日和', reading: 'びより' },
              { text: 'かな、それとも' },
              { text: 'おうちで' },
              { text: 'ゆっくりしたい' },
              { text: '日？', reading: 'ひ？' },
            ],
            'How’s the weather over on your side today? Nice walking weather, or a cozy stay-inside day?',
          ),
        },
        {
          id: 'ja_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  ...regionSegs,
                  { text: 'にはもう' },
                  { text: '長', reading: 'なが' },
                  { text: 'く' },
                  { text: '住', reading: 'す' },
                  { text: 'んでるの？ずっと' },
                  { text: '地元', reading: 'じもと' },
                  { text: 'なのか、' },
                  { text: '引', reading: 'ひ' },
                  { text: 'っ' },
                  { text: '越', reading: 'こ' },
                  { text: 'してきたのか' },
                  { text: '気', reading: 'き' },
                  { text: 'になるな！' },
                ]
              : [
                  { text: '今', reading: 'いま' },
                  { text: '住', reading: 'す' },
                  { text: 'んでる' },
                  { text: '地域', reading: 'ちいき' },
                  { text: 'にはもう' },
                  { text: '長', reading: 'なが' },
                  { text: 'くいるの？ずっとそこ？それとも' },
                  { text: '引', reading: 'ひ' },
                  { text: 'っ' },
                  { text: '越', reading: 'こ' },
                  { text: 'してきたの？' },
                ],
            region
              ? `Have you lived in ${region} for a long time? Are you originally from there, or did you move?`
              : 'Have you lived in your area for a long time? Did you grow up there or move from somewhere else?',
          ),
        },
        {
          id: 'ja_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '最近', reading: 'さいきん' },
              { text: 'ハマってる' },
              { text: '趣味', reading: 'しゅみ' },
              { text: 'とかってある？' },
              { text: '休', reading: 'やす' },
              { text: 'みの' },
              { text: '日', reading: 'ひ' },
              { text: 'に' },
              { text: 'つい' },
              { text: '時間', reading: 'じかん' },
              { text: 'を' },
              { text: '忘', reading: 'わす' },
              { text: 'れちゃうこと、' },
              { text: '教', reading: 'おし' },
              { text: 'えてよ！' },
            ],
            'Any hobbies you’ve been really into lately? Tell me something that makes you lose track of time on your days off!',
          ),
        },
      );
      break;

    case 'ja-TYO':
      options.push(
        {
          id: 'ja_tyo_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: 'そっちの' },
              { text: '天気', reading: 'てんき' },
              { text: '、' },
              { text: '今日', reading: 'きょう' },
              { text: 'どんな' },
              { text: '感', reading: 'かん' },
              { text: 'じ？' },
              { text: 'こっちは' },
              { text: '散歩', reading: 'さんぽ' },
              { text: 'したくなる' },
              { text: '空気', reading: 'くうき' },
              { text: 'だよ〜！' },
            ],
            'How’s the weather feeling over by you today? Over here it’s total strolling weather!',
          ),
        },
        {
          id: 'ja_tyo_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  ...regionSegs,
                  { text: 'って' },
                  { text: '長', reading: 'なが' },
                  { text: 'く' },
                  { text: '住', reading: 'す' },
                  { text: 'んでるの？' },
                  { text: '最初', reading: 'さいしょ' },
                  { text: 'からそっち？それとも' },
                  { text: '途中', reading: 'とちゅう' },
                  { text: 'で' },
                  { text: '引', reading: 'ひ' },
                  { text: 'っ' },
                  { text: '越', reading: 'こ' },
                  { text: 'してきたの？' },
                ]
              : [
                  { text: '今', reading: 'いま' },
                  { text: 'のところって' },
                  { text: '長', reading: 'なが' },
                  { text: 'く' },
                  { text: '住', reading: 'す' },
                  { text: 'んでるの？ずっと' },
                  { text: '地元', reading: 'じもと' },
                  { text: 'なのかな？' },
                ],
            region
              ? `Have you been living in ${region} for a while? Were you always from there, or did you move?`
              : 'Have you lived where you are for a while? Is it your hometown, or did you move there?',
          ),
        },
        {
          id: 'ja_tyo_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '最近', reading: 'さいきん' },
              { text: 'ちょっと' },
              { text: '夢中', reading: 'むちゅう' },
              { text: 'になってる' },
              { text: '趣味', reading: 'しゅみ' },
              { text: 'ってある？' },
              { text: '音楽', reading: 'おんがく' },
              { text: 'でも' },
              { text: '料理', reading: 'りょうり' },
              { text: 'でも' },
              { text: '何でも' , reading: 'なんでも' },
              { text: '聞', reading: 'き' },
              { text: 'きたいな！' },
            ],
            'Is there a hobby you’ve been hooked on lately? Music, cooking, anything — I’d love to hear!',
          ),
        },
      );
      break;

    case 'ja-OSA':
      options.push(
        {
          id: 'ja_osa_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: 'そっちの' },
              { text: '天気', reading: 'てんき' },
              { text: '、' },
              { text: '今日', reading: 'きょう' },
              { text: 'どんなん？' },
              { text: '外', reading: 'そと' },
              { text: '出', reading: 'で' },
              { text: 'たくなる' },
              { text: '陽気', reading: 'ようき' },
              { text: 'か、それとも' },
              { text: '家', reading: 'いえ' },
              { text: 'でゴロゴロ' },
              { text: '日和', reading: 'びより' },
              { text: 'か？' },
            ],
            'How’s the weather over your way today? Nice enough to head out, or a lazy stay-home day?',
          ),
        },
        {
          id: 'ja_osa_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  ...regionSegs,
                  { text: 'にはもう' },
                  { text: '長', reading: 'なが' },
                  { text: 'いこと' },
                  { text: '住', reading: 'す' },
                  { text: 'んでるん？ずっと' },
                  { text: '地元', reading: 'じもと' },
                  { text: 'なん、それとも' },
                  { text: '引', reading: 'ひ' },
                  { text: 'っ' },
                  { text: '越', reading: 'こ' },
                  { text: 'してきたん？' },
                ]
              : [
                  { text: '今', reading: 'いま' },
                  { text: 'のところって' },
                  { text: '何年', reading: 'なんねん' },
                  { text: 'ぐらい' },
                  { text: '住', reading: 'す' },
                  { text: 'んでるん？ずっとそこ？' },
                ],
            region
              ? `Have you lived in ${region} a long time? Always been local there, or did you move in later?`
              : 'About how many years have you lived where you are now? Always been from there?',
          ),
        },
        {
          id: 'ja_osa_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: 'なあなあ、' },
              { text: '最近', reading: 'さいきん' },
              { text: 'ドハマりしてる' },
              { text: '趣味', reading: 'しゅみ' },
              { text: 'ってある？' },
              { text: '俺', reading: 'おれ' },
              { text: 'にも' },
              { text: '教', reading: 'おし' },
              { text: 'えてや！' },
            ],
            'Hey, got any hobbies you’re totally hooked on lately? Tell me all about it!',
          ),
        },
      );
      break;

    case 'ja-KYU':
      options.push(
        {
          id: 'ja_kyu_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: 'そっちの' },
              { text: '天気', reading: 'てんき' },
              { text: 'は' },
              { text: '今日', reading: 'きょう' },
              { text: 'どうね？' },
              { text: '過', reading: 'す' },
              { text: 'ごしやすかったら' },
              { text: 'よかね〜！' },
            ],
            'How’s the weather over your way today? Hope it’s nice and comfortable!',
          ),
        },
        {
          id: 'ja_kyu_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  ...regionSegs,
                  { text: 'には' },
                  { text: '長', reading: 'なが' },
                  { text: 'く' },
                  { text: '住', reading: 'す' },
                  { text: 'んどると？ずっとそっち' },
                  { text: '出身', reading: 'しゅっしん' },
                  { text: '？それとも' },
                  { text: '引', reading: 'ひ' },
                  { text: 'っ' },
                  { text: '越', reading: 'こ' },
                  { text: 'してきたと？' },
                ]
              : [
                  { text: '今', reading: 'いま' },
                  { text: '住', reading: 'す' },
                  { text: 'んどるところは' },
                  { text: '長', reading: 'なが' },
                  { text: 'いと？ずっとそっちにおると？' },
                ],
            region
              ? `Have you lived in ${region} for long? Are you originally from there, or did you move?`
              : 'Have you lived in your area for long? Have you always been there?',
          ),
        },
        {
          id: 'ja_kyu_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '休', reading: 'やす' },
              { text: 'みの' },
              { text: '日', reading: 'ひ' },
              { text: 'とか、' },
              { text: '最近', reading: 'さいきん' },
              { text: '楽', reading: 'たの' },
              { text: 'しんどる' },
              { text: '趣味', reading: 'しゅみ' },
              { text: 'ってある？ばり' },
              { text: '聞', reading: 'き' },
              { text: 'きたいけん' },
              { text: '教', reading: 'おし' },
              { text: 'えて！' },
            ],
            'What hobbies have you been enjoying on your days off lately? I’d love to hear!',
          ),
        },
      );
      break;

    case 'zh-TW':
      options.push(
        {
          id: 'zh_tw_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: '你', reading: 'nǐ' },
              { text: '那邊', reading: 'nàbiān' },
              { text: '今天', reading: 'jīntiān' },
              { text: '天氣', reading: 'tiānqì' },
              { text: '怎麼樣', reading: 'zěnmeyàng' },
              { text: '呀', reading: 'ya' },
              { text: '？' },
              { text: '適合', reading: 'shìhé' },
              { text: '出門', reading: 'chūmén' },
              { text: '散步', reading: 'sànbù' },
              { text: '還是', reading: 'háishì' },
              { text: '窩在', reading: 'wōzài' },
              { text: '家裡', reading: 'jiālǐ' },
              { text: '？' },
            ],
            'How’s the weather over on your side today? Good for a walk outside or staying cozy at home?',
          ),
        },
        {
          id: 'zh_tw_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  { text: '你', reading: 'nǐ' },
                  { text: '在', reading: 'zài' },
                  ...regionSegs,
                  { text: '住', reading: 'zhù' },
                  { text: '很久', reading: 'hěnjiǔ' },
                  { text: '了', reading: 'le' },
                  { text: '嗎', reading: 'ma' },
                  { text: '？' },
                  { text: '是', reading: 'shì' },
                  { text: '從小', reading: 'cóngxiǎo' },
                  { text: '在', reading: 'zài' },
                  { text: '那裡', reading: 'nàlǐ' },
                  { text: '長大', reading: 'zhǎngdà' },
                  { text: '，' },
                  { text: '還是', reading: 'háishì' },
                  { text: '後來', reading: 'hòulái' },
                  { text: '搬過去', reading: 'bān guòqù' },
                  { text: '的', reading: 'de' },
                  { text: '呀', reading: 'ya' },
                  { text: '？' },
                ]
              : [
                  { text: '你', reading: 'nǐ' },
                  { text: '在', reading: 'zài' },
                  { text: '現在', reading: 'xiànzài' },
                  { text: '住', reading: 'zhù' },
                  { text: '的', reading: 'de' },
                  { text: '地方', reading: 'dìfāng' },
                  { text: '待', reading: 'dāi' },
                  { text: '很久', reading: 'hěnjiǔ' },
                  { text: '了', reading: 'le' },
                  { text: '嗎', reading: 'ma' },
                  { text: '？' },
                  { text: '一直', reading: 'yìzhí' },
                  { text: '住', reading: 'zhù' },
                  { text: '那邊', reading: 'nàbiān' },
                  { text: '還是', reading: 'háishì' },
                  { text: '搬過去', reading: 'bān guòqù' },
                  { text: '的', reading: 'de' },
                  { text: '？' },
                ],
            region
              ? `Have you lived in ${region} for a long time? Did you grow up there, or move there later?`
              : 'Have you lived in your area for a long time? Always been from there, or did you move?',
          ),
        },
        {
          id: 'zh_tw_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '平常', reading: 'píngcháng' },
              { text: '放假', reading: 'fàngjià' },
              { text: '的', reading: 'de' },
              { text: '時候', reading: 'shíhou' },
              { text: '，' },
              { text: '你', reading: 'nǐ' },
              { text: '最近', reading: 'zuìjìn' },
              { text: '最', reading: 'zuì' },
              { text: '沉迷', reading: 'chénmí' },
              { text: '什麼', reading: 'shénme' },
              { text: '興趣', reading: 'xìngqù' },
              { text: '或', reading: 'huò' },
              { text: '嗜好', reading: 'shìhào' },
              { text: '呀', reading: 'ya' },
              { text: '？' },
            ],
            'On your days off lately, what hobbies or interests have you been really into?',
          ),
        },
      );
      break;

    case 'yue':
      options.push(
        {
          id: 'yue_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: '你', reading: 'nei5' },
              { text: '嗰邊', reading: 'go2 bin1' },
              { text: '今日', reading: 'gam1 jat6' },
              { text: '天氣', reading: 'tin1 hei3' },
              { text: '點呀', reading: 'dim2 aa3' },
              { text: '？' },
              { text: '啱唔啱', reading: 'ngaam1 m4 ngaam1' },
              { text: '出街', reading: 'ceot1 gaai1' },
              { text: '行吓', reading: 'haang4 haa5' },
              { text: '呀', reading: 'aa3' },
              { text: '？' },
            ],
            'How’s the weather over on your side today? Good weather to head out for a stroll?',
          ),
        },
        {
          id: 'yue_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  { text: '你', reading: 'nei5' },
                  { text: '喺', reading: 'hai2' },
                  ...regionSegs,
                  { text: '住咗', reading: 'zyu6 zo2' },
                  { text: '好耐', reading: 'hou2 noi6' },
                  { text: '未呀', reading: 'mei6 aa3' },
                  { text: '？' },
                  { text: '一向', reading: 'jat1 hoeng3' },
                  { text: '喺嗰邊', reading: 'hai2 go2 bin1' },
                  { text: '長大', reading: 'zoeng2 daai6' },
                  { text: '定', reading: 'ding6' },
                  { text: '後來', reading: 'hau6 loi4' },
                  { text: '搬過去', reading: 'bun1 gwo3 heoi3' },
                  { text: '㗎', reading: 'gaa3' },
                  { text: '？' },
                ]
              : [
                  { text: '你', reading: 'nei5' },
                  { text: '喺', reading: 'hai2' },
                  { text: '而家', reading: 'ji4 gaa1' },
                  { text: '嗰區', reading: 'go2 keoi1' },
                  { text: '住咗', reading: 'zyu6 zo2' },
                  { text: '幾耐', reading: 'gei2 noi6' },
                  { text: '呀', reading: 'aa3' },
                  { text: '？' },
                  { text: '一向', reading: 'jat1 hoeng3' },
                  { text: '喺嗰度', reading: 'hai2 go2 dou6' },
                  { text: '定', reading: 'ding6' },
                  { text: '搬過去', reading: 'bun1 gwo3 heoi3' },
                  { text: '？' },
                ],
            region
              ? `Have you lived in ${region} for long? Did you grow up there or move over later?`
              : 'How long have you lived in your area? Have you always been there or did you move?',
          ),
        },
        {
          id: 'yue_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '最近', reading: 'zeoi3 gan6' },
              { text: '放假', reading: 'fong3 gaa3' },
              { text: '你', reading: 'nei5' },
              { text: '最鍾意', reading: 'zeoi3 zung1 ji3' },
              { text: '玩咩', reading: 'waan2 me1' },
              { text: '興趣', reading: 'hing3 ceoi3' },
              { text: '呀', reading: 'aa3' },
              { text: '？' },
              { text: '講啲', reading: 'gong2 di1' },
              { text: '嚟', reading: 'lai4' },
              { text: '聽吓', reading: 'teng1 haa5' },
              { text: '！' },
            ],
            'What hobbies have you been loving on your days off lately? Tell me about them!',
          ),
        },
      );
      break;

    case 'zh-CL':
      options.push(
        {
          id: 'zh_cl_weather_subtle',
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: '不知', reading: 'bùzhī' },
              { text: '君', reading: 'jūn' },
              { text: '處', reading: 'chù' },
              { text: '今日', reading: 'jīnrì' },
              { text: '天色', reading: 'tiānsè' },
              { text: '如何', reading: 'rúhé' },
              { text: '？' },
              { text: '風和日麗', reading: 'fēng hé rì lì' },
              { text: '，' },
              { text: '抑或', reading: 'yìhuò' },
              { text: '細雨', reading: 'xìyǔ' },
              { text: '微涼', reading: 'wēiliáng' },
              { text: '？' },
            ],
            'I wonder how the skies look where you are today — gentle sunshine, or a cool drizzle?',
          ),
        },
        {
          id: 'zh_cl_region_roots',
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  { text: '敢問', reading: 'gǎnwèn' },
                  { text: '閣下', reading: 'géxià' },
                  { text: '居於', reading: 'jūyú' },
                  ...regionSegs,
                  { text: '已有', reading: 'yǐyǒu' },
                  { text: '幾載', reading: 'jǐzǎi' },
                  { text: '？' },
                  { text: '乃', reading: 'nǎi' },
                  { text: '故鄉', reading: 'gùxiāng' },
                  { text: '舊地', reading: 'jiùdì' },
                  { text: '，' },
                  { text: '抑或', reading: 'yìhuò' },
                  { text: '日後', reading: 'rìhòu' },
                  { text: '遷居', reading: 'qiānjū' },
                  { text: '而至', reading: 'érzhì' },
                  { text: '？' },
                ]
              : [
                  { text: '敢問', reading: 'gǎnwèn' },
                  { text: '閣下', reading: 'géxià' },
                  { text: '居於', reading: 'jūyú' },
                  { text: '此方', reading: 'cǐfāng' },
                  { text: '已有', reading: 'yǐyǒu' },
                  { text: '幾載', reading: 'jǐzǎi' },
                  { text: '？' },
                  { text: '乃', reading: 'nǎi' },
                  { text: '故里', reading: 'gùlǐ' },
                  { text: '，' },
                  { text: '抑或', reading: 'yìhuò' },
                  { text: '遠行', reading: 'yuǎnxíng' },
                  { text: '遷居', reading: 'qiānjū' },
                  { text: '？' },
                ],
            region
              ? `May I ask how many years you have resided in ${region}? Is it your native homeland, or did you move there later?`
              : 'May I ask how long you have lived in your current home? Is it your birthplace, or did you relocate there?',
          ),
        },
        {
          id: 'zh_cl_hobby',
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '閒暇', reading: 'xiánxiá' },
              { text: '之時', reading: 'zhīshí' },
              { text: '，' },
              { text: '閣下', reading: 'géxià' },
              { text: '最愛', reading: 'zuì’ài' },
              { text: '何種', reading: 'hézhǒng' },
              { text: '雅好', reading: 'yǎhào' },
              { text: '？' },
              { text: '願聞其詳', reading: 'yuàn wén qí xiáng' },
              { text: '！' },
            ],
            'In your hours of leisure, what pastime or hobby brings you the greatest joy? I would love to hear!',
          ),
        },
      );
      break;

    case 'zh-HEN':
    case 'zh-LM':
    case 'zh-DJ':
      options.push(
        {
          id: `${language}_weather_subtle`,
          topic: 'weather_subtle',
          message: makePenpalOpener(
            [
              { text: '你', reading: 'nǐ' },
              { text: '那边儿', reading: 'nàbiānr' },
              { text: '今儿', reading: 'jīnr' },
              { text: '天气', reading: 'tiānqì' },
              { text: '咋样', reading: 'zǎyàng' },
              { text: '？' },
              { text: '敞亮', reading: 'chǎngliang' },
              { text: '不', reading: 'bu' },
              { text: '，' },
              { text: '还是', reading: 'háishì' },
              { text: '阴沉沉', reading: 'yīnchénchén' },
              { text: '的', reading: 'de' },
              { text: '？' },
            ],
            'How’s the weather over on your side today? Bright and clear, or gloomy?',
          ),
        },
        {
          id: `${language}_region_roots`,
          topic: 'region_roots',
          message: makePenpalOpener(
            region
              ? [
                  { text: '你', reading: 'nǐ' },
                  { text: '在', reading: 'zài' },
                  ...regionSegs,
                  { text: '待了', reading: 'dāile' },
                  { text: '几年', reading: 'jǐnián' },
                  { text: '了', reading: 'le' },
                  { text: '？' },
                  { text: '打小', reading: 'dǎxiǎo' },
                  { text: '就', reading: 'jiù' },
                  { text: '那儿', reading: 'nàr' },
                  { text: '长大的', reading: 'zhǎngdà de' },
                  { text: '，' },
                  { text: '还是', reading: 'háishì' },
                  { text: '后来', reading: 'hòulái' },
                  { text: '搬过去', reading: 'bān guòqù' },
                  { text: '的', reading: 'de' },
                  { text: '？' },
                ]
              : [
                  { text: '你', reading: 'nǐ' },
                  { text: '在', reading: 'zài' },
                  { text: '现在', reading: 'xiànzài' },
                  { text: '那地界儿', reading: 'nà dìjièr' },
                  { text: '待', reading: 'dāi' },
                  { text: '多久', reading: 'duōjiǔ' },
                  { text: '了', reading: 'le' },
                  { text: '？' },
                  { text: '一直', reading: 'yìzhí' },
                  { text: '住那儿', reading: 'zhù nàr' },
                  { text: '还是', reading: 'háishì' },
                  { text: '搬过去', reading: 'bān guòqù' },
                  { text: '的', reading: 'de' },
                  { text: '？' },
                ],
            region
              ? `How many years have you been in ${region}? Did you grow up there or move over later?`
              : 'How long have you lived in your neck of the woods? Always from there, or did you move?',
          ),
        },
        {
          id: `${language}_hobby`,
          topic: 'hobby',
          message: makePenpalOpener(
            [
              { text: '咱', reading: 'zán' },
              { text: '聊点儿', reading: 'liáo diǎnr' },
              { text: '好玩儿', reading: 'hǎowánr' },
              { text: '的', reading: 'de' },
              { text: '——' },
              { text: '你', reading: 'nǐ' },
              { text: '最近', reading: 'zuìjìn' },
              { text: '闲下来', reading: 'xián xiàlái' },
              { text: '最爱', reading: 'zuì’ài' },
              { text: '折腾', reading: 'zhēteng' },
              { text: '啥', reading: 'shá' },
              { text: '爱好', reading: 'àihào' },
              { text: '？' },
            ],
            'Let’s talk about something fun — what hobby have you been most into in your free time lately?',
          ),
        },
      );
      break;

    case 'fr':
      options.push(
        {
          id: 'fr_weather_subtle',
          topic: 'weather_subtle',
          message: makeWordOpener(
            'Il fait quel temps chez toi aujourd’hui ? Plutôt balade dehors ou chocolat chaud à la maison ?',
            'What’s the weather like over by you today? More of a walk-outside day or hot-chocolate-at-home day?',
          ),
        },
        {
          id: 'fr_region_roots',
          topic: 'region_roots',
          message: makeWordOpener(
            region
              ? `Tu vis dans la région de ${region} depuis longtemps ? Tu y as grandi, ou tu as déménagé là-bas plus tard ?`
              : 'Tu habites dans ton coin depuis longtemps ? Tu es originaire de là-bas ou tu as déménagé ?',
            region
              ? `Have you lived in ${region} for a long time? Did you grow up there, or move there later?`
              : 'Have you lived in your area for a long time? Are you originally from there, or did you move?',
          ),
        },
        {
          id: 'fr_hobby',
          topic: 'hobby',
          message: makeWordOpener(
            'En dehors du boulot ou des études, c’est quoi le passe-temps qui te passionne le plus en ce moment ?',
            'Outside of work or school, what hobby has been captivating you the most lately?',
          ),
        },
      );
      break;

    case 'ko':
      options.push(
        {
          id: 'ko_weather_subtle',
          topic: 'weather_subtle',
          message: makeWordOpener(
            '오늘 그쪽 날씨는 어때요? 산책하기 좋은 날이에요, 아니면 집에서 쉬고 싶은 날이에요?',
            'How’s the weather over on your side today? Nice for a walk, or a stay-home-and-chill kind of day?',
          ),
        },
        {
          id: 'ko_region_roots',
          topic: 'region_roots',
          message: makeWordOpener(
            region
              ? `${region} 쪽에서는 오래 사셨어요? 원래 거기 출신이에요, 아니면 나중에 이사 간 거예요?`
              : '지금 사는 동네에서는 오래 사셨어요? 원래 거기서 자랐어요, 아니면 이사 왔어요?',
            region
              ? `Have you lived in ${region} for a long time? Are you originally from there, or did you move later?`
              : 'Have you lived in your area for a long time? Did you grow up there or move from somewhere else?',
          ),
        },
        {
          id: 'ko_hobby',
          topic: 'hobby',
          message: makeWordOpener(
            '요즘 시간 날 때 제일 푹 빠져 있는 취미 있어요? 저도 궁금해요!',
            'Is there a hobby you’ve been totally into during your free time lately? I’m curious!',
          ),
        },
      );
      break;

    case 'es':
      options.push(
        {
          id: 'es_weather_subtle',
          topic: 'weather_subtle',
          message: makeWordOpener(
            '¿Qué tal está el clima por allá hoy? ¿Dan ganas de salir a caminar o de quedarse a gusto en casa?',
            'How’s the weather over your way today? Makes you want to head out for a walk or stay cozy at home?',
          ),
        },
        {
          id: 'es_region_roots',
          topic: 'region_roots',
          message: makeWordOpener(
            region
              ? `¿Llevas mucho tiempo viviendo en ${region}? ¿Siempre has sido de allá o te mudaste después?`
              : '¿Llevas mucho tiempo viviendo por donde estás? ¿Siempre fuiste de allá o te mudaste?',
            region
              ? `Have you been living in ${region} for long? Were you always from there, or did you move later?`
              : 'Have you lived in your area for long? Were you always from there, or did you move?',
          ),
        },
        {
          id: 'es_hobby',
          topic: 'hobby',
          message: makeWordOpener(
            '¿Qué pasatiempo o hobby te tiene súper clavado últimamente en tus ratos libres?',
            'What hobby or pastime has had you totally hooked in your free time lately?',
          ),
        },
      );
      break;

    case 'de':
      options.push(
        {
          id: 'de_weather_subtle',
          topic: 'weather_subtle',
          message: makeWordOpener(
            'Wie ist das Wetter heute bei dir so? Eher spazieren gehen oder gemütlich drinnen bleiben?',
            'How’s the weather over by you today? More of a go-for-a-walk day or stay cozy inside?',
          ),
        },
        {
          id: 'de_region_roots',
          topic: 'region_roots',
          message: makeWordOpener(
            region
              ? `Wohnst du schon lange in ${region}? Bist du dort aufgewachsen oder irgendwann hingezogen?`
              : 'Wohnst du schon lange in deiner Gegend? Kommst du ursprünglich von dort oder bist du hingezogen?',
            region
              ? `Have you lived in ${region} for long? Did you grow up there, or move there at some point?`
              : 'Have you lived in your area for long? Are you originally from there, or did you move?',
          ),
        },
        {
          id: 'de_hobby',
          topic: 'hobby',
          message: makeWordOpener(
            'Welches Hobby macht dir in letzter Zeit in deiner Freizeit am meisten Spaß?',
            'What hobby have you been enjoying most in your free time lately?',
          ),
        },
      );
      break;

    default: {
      const subtleWeatherByLang: Record<string, string> = {
        'en-US': `Hey! How’s the weather treating you over on your end this ${timeOfDay}? Walk-outside vibe or cozy indoors?`,
        'en-GB': `Alright! How’s the weather holding up on your end this ${timeOfDay}? Proper cuppa-indoors weather or decent enough for a stroll?`,
        'en-CAJ': `Hey cher, how’s the weather treatin’ you over on your side this ${timeOfDay}? Good enough to sit out on the porch?`,
        'en-TX': `Howdy! How’s the weather treatin’ y’all over on your end this ${timeOfDay}?`,
        'en-VAL': `Hiii! Wait, how’s the weather on your side today? Like, cute walk-around vibes or total cozy stay-in weather?`,
        'en-STR': `Yo, how’s the weather lookin’ out your way this ${timeOfDay}?`,
        'en-MOB': `Hey, how’s the weather treatin’ ya out your way this ${timeOfDay}? Decent out there or stay-inside weather?`,
      };
      const rootsByLang: Record<string, string> = {
        'en-US': region
          ? `By the way, how long have you been living in ${region}? Did you grow up there, or move over from somewhere else?`
          : `By the way, have you always lived in your area, or did you move there from somewhere else?`,
        'en-GB': region
          ? `Curious — how long have you lived in ${region}? Are you originally from there, or did you relocate at some point?`
          : `Curious — have you lived in your neck of the woods for ages, or did you move there?`,
        'en-CAJ': region
          ? `Say, cher, how long you been stayin’ out in ${region}? You grew up there, or you moved over later on?`
          : `Say, cher, you been stayin’ in your neck of the woods a long time, or you moved there from somewhere else?`,
        'en-TX': region
          ? `Say, how long have y’all been out in ${region}? Always from there, or did you move on in from somewhere else?`
          : `Say, have y’all always lived in your neck of the woods, or did you move there from somewhere else?`,
        'en-VAL': region
          ? `Okay random question — how long have you lived in ${region}? Like, did you totally grow up there or move later?`
          : `Okay random question — did you like totally grow up where you live now, or did you move there?`,
        'en-STR': region
          ? `Real talk, how long you been out in ${region}? Always been from there, or you move out that way later?`
          : `Real talk, you been stayin’ in your area for a minute, or you move there from somewhere else?`,
        'en-MOB': region
          ? `Tell me somethin’ — how long you been livin’ in ${region}? Born and raised there, or did ya move in later?`
          : `Tell me somethin’ — you born and raised where you live now, or did ya move there?`,
      };
      const hobbyByLang: Record<string, string> = {
        'en-US': `Outside of work or school, what hobbies have you been super into lately?`,
        'en-GB': `When you’ve got a proper free evening, what hobbies have been keeping you hooked lately?`,
        'en-CAJ': `When you ain’t busy workin’, what kinda hobbies or fun stuff you been gettin’ into lately, yeah?`,
        'en-TX': `When you’ve got a free afternoon to yourself, what hobbies have you been enjoyin’ lately?`,
        'en-VAL': `Okay spill — what hobbies or random obsessions have you literally been into lately?`,
        'en-STR': `When you got free time to chill, what hobbies you been heavy into lately?`,
        'en-MOB': `When you’re off the clock, what hobbies keep ya busy these days? Gimme the scoop!`,
      };

      const w = subtleWeatherByLang[language] ?? subtleWeatherByLang['en-US'];
      const r = rootsByLang[language] ?? rootsByLang['en-US'];
      const h = hobbyByLang[language] ?? hobbyByLang['en-US'];
      options.push(
        { id: `${language}_weather_subtle`, topic: 'weather_subtle', message: makeWordOpener(w, w) },
        { id: `${language}_region_roots`, topic: 'region_roots', message: makeWordOpener(r, r) },
        { id: `${language}_hobby`, topic: 'hobby', message: makeWordOpener(h, h) },
      );
      break;
    }
  }

  return options;
}

/**
 * Builds 5–7 instant, zero-network, dialect-authentic starter topics informed by the learner's
 * opt-in `LocalContextSnapshot` — blending subtle non-revealing weather checks, broader
 * state/region roots questions, hobby curiosity, and occasional city/headline openers.
 */
export function buildOfflineLocalStarterOptions(
  language: LanguageCode,
  localContext: LocalContextSnapshot,
  now: Date = new Date(),
): StarterGreetingOption[] {
  const city = buildLocalPlaceLabel(localContext);
  if (!city) return [];

  const weather = localContext.weatherSummary?.trim() || '';
  const headlines = filterConversationFriendlyHeadlines(localContext.headlines ?? [], 2);
  const topHeadline = headlines[0] || '';
  const secondHeadline = headlines[1] || '';
  const timeOfDay = formatLocalTimeOfDay(now);

  const citySegs: TextSegment[] = splitPlainTextSegments(city);
  const weatherSegs: TextSegment[] = weather ? splitPlainTextSegments(weather) : [];
  const headlineSegs: TextSegment[] = topHeadline ? splitPlainTextSegments(topHeadline) : [];
  const options: StarterGreetingOption[] = [
    ...buildSubtleAndBroadStarterOptions(language, localContext, now),
  ];

  switch (language) {
    case 'ja':
      options.push(
        {
          id: 'ja_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  ...citySegs,
                  { text: 'は' },
                  { text: '今', reading: 'いま' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」なんだって？' },
                  { text: 'そんな' },
                  { text: '天気', reading: 'てんき' },
                  { text: 'の' },
                  { text: '日', reading: 'ひ' },
                  { text: 'は' },
                  { text: '何', reading: 'なに' },
                  { text: 'して' },
                  {
                    text: '過ごす',
                    reading: 'すごす',
                    parts: [
                      { text: '過', reading: 'す' },
                      { text: 'ごす' },
                    ],
                  },
                  { text: 'のが' },
                  {
                    text: '好き？',
                    reading: 'すき？',
                    parts: [
                      { text: '好', reading: 'す' },
                      { text: 'き？' },
                    ],
                  },
                ]
              : [
                  ...citySegs,
                  { text: 'の' },
                  { text: '今日', reading: 'きょう' },
                  { text: 'の' },
                  { text: '雰囲気', reading: 'ふんいき' },
                  { text: 'はどう？' },
                  { text: '近く', reading: 'ちかく', parts: [{ text: '近', reading: 'ちか' }, { text: 'く' }] },
                  { text: 'で' },
                  {
                    text: 'お気に入りの',
                    reading: 'おきにいりの',
                    parts: [
                      { text: 'お' },
                      { text: '気', reading: 'き' },
                      { text: 'に' },
                      { text: '入', reading: 'い' },
                      { text: 'りの' },
                    ],
                  },
                  { text: '場所', reading: 'ばしょ' },
                  { text: 'って' },
                  { text: 'ある？' },
                ],
            weather
              ? `I heard it’s ${weather} in ${city} right now! On weather days like this, how do you like to spend your time?`
              : `How’s the vibe in ${city} today? Do you have a favorite spot around town?`,
          ),
        },
        {
          id: 'ja_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: 'もし' },
              { text: '僕', reading: 'ぼく' },
              { text: 'が' },
              ...citySegs,
              { text: 'に' },
              { text: '遊び', reading: 'あそび', parts: [{ text: '遊', reading: 'あそ' }, { text: 'び' }] },
              { text: 'に' },
              { text: '行ったら、', reading: 'いったら、', parts: [{ text: '行', reading: 'い' }, { text: 'ったら、' }] },
              { text: '最初', reading: 'さいしょ' },
              { text: 'に' },
              { text: 'どこへ' },
              {
                text: '案内',
                reading: 'あんない',
              },
              { text: 'してくれる？' },
            ],
            `If I came to visit ${city}, where would you take me first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'ja_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              ...citySegs,
              { text: 'の' },
              { text: '話題', reading: 'わだい' },
              { text: 'で「' },
              ...headlineSegs,
              { text: '」って' },
              { text: '見たよ！', reading: 'みたよ！', parts: [{ text: '見', reading: 'み' }, { text: 'たよ！' }] },
              { text: '近く', reading: 'ちかく', parts: [{ text: '近', reading: 'ちか' }, { text: 'く' }] },
              { text: 'でも' },
              { text: '盛り上がってる？', reading: 'もりあがってる？', parts: [{ text: '盛', reading: 'も' }, { text: 'り' }, { text: '上', reading: 'あ' }, { text: 'がってる？' }] },
            ],
            `I saw "${topHeadline}" buzzing around ${city}! Are people talking about it near you?`,
          ),
        });
      }
      break;

    case 'ja-TYO':
      options.push(
        {
          id: 'ja_tyo_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  ...citySegs,
                  { text: '、' },
                  { text: '今', reading: 'いま' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」なんだね！' },
                  { text: '今日', reading: 'きょう' },
                  { text: 'は' },
                  { text: '外', reading: 'そと' },
                  { text: 'に' },
                  { text: '出たくなる', reading: 'でたくなる', parts: [{ text: '出', reading: 'で' }, { text: 'たくなる' }] },
                  { text: '感じ？', reading: 'かんじ？', parts: [{ text: '感', reading: 'かん' }, { text: 'じ？' }] },
                  { text: 'それとも' },
                  { text: 'おうち', reading: 'おうち' },
                  { text: '派？', reading: 'は？' },
                ]
              : [
                  ...citySegs,
                  { text: 'って' },
                  { text: 'どんな' },
                  { text: '街', reading: 'まち' },
                  { text: 'なの？' },
                  { text: 'おすすめ' },
                  { text: 'の' },
                  { text: 'スポット' },
                  { text: '教えてよ！', reading: 'おしえてよ！', parts: [{ text: '教', reading: 'おし' }, { text: 'えてよ！' }] },
                ],
            weather
              ? `Oh, it’s ${weather} in ${city} right now! Does it make you want to head outside or stay cozy indoors?`
              : `What’s ${city} like? Tell me one of your favorite spots there!`,
          ),
        },
        {
          id: 'ja_tyo_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              ...citySegs,
              { text: 'で' },
              { text: '週末', reading: 'しゅうまつ' },
              { text: 'に' },
              { text: 'ふらっと' },
              { text: '行く', reading: 'いく', parts: [{ text: '行', reading: 'い' }, { text: 'く' }] },
              { text: 'なら、' },
              { text: 'どこが' },
              { text: '一番', reading: 'いちばん' },
              { text: 'お気に入り？', reading: 'おきにいり？', parts: [{ text: 'お' }, { text: '気', reading: 'き' }, { text: 'に' }, { text: '入', reading: 'い' }, { text: 'り？' }] },
            ],
            `If you’re just wandering around ${city} on a weekend, what’s your favorite spot?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'ja_tyo_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              ...citySegs,
              { text: 'で「' },
              ...headlineSegs,
              { text: '」って' },
              { text: 'ニュース' },
              { text: '見かけたよ！', reading: 'みかけたよ！', parts: [{ text: '見', reading: 'み' }, { text: 'かけたよ！' }] },
              { text: 'ちょっと' },
              { text: '気にならない？', reading: 'きにならない？', parts: [{ text: '気', reading: 'き' }, { text: 'にならない？' }] },
            ],
            `I spotted "${topHeadline}" in ${city} news! Doesn’t that sound intriguing?`,
          ),
        });
      }
      break;

    case 'ja-OSA':
      options.push(
        {
          id: 'ja_osa_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  ...citySegs,
                  { text: 'は' },
                  { text: '今', reading: 'いま' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」なんやて？' },
                  { text: 'こんな' },
                  { text: '日', reading: 'ひ' },
                  { text: 'は' },
                  { text: '何', reading: 'なに' },
                  { text: '食うたら', reading: 'くうたら', parts: [{ text: '食', reading: 'く' }, { text: 'うたら' }] },
                  { text: '最高', reading: 'さいこう' },
                  { text: 'やろな！' },
                ]
              : [
                  ...citySegs,
                  { text: 'で' },
                  { text: 'めっちゃ' },
                  { text: 'うまい' },
                  { text: '店', reading: 'みせ' },
                  { text: 'あったら' },
                  { text: '教えてや！', reading: 'おしえてや！', parts: [{ text: '教', reading: 'おし' }, { text: 'えてや！' }] },
                ],
            weather
              ? `Wait, it’s ${weather} in ${city} right now? What’s the ultimate food to eat on a day like that?!`
              : `Got any seriously delicious spots in ${city}? Tell me all about them!`,
          ),
        },
        {
          id: 'ja_osa_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: 'もし' },
              { text: '俺', reading: 'おれ' },
              { text: 'が' },
              ...citySegs,
              { text: '行ったら、', reading: 'いったら、', parts: [{ text: '行', reading: 'い' }, { text: 'ったら、' }] },
              { text: '絶対', reading: 'ぜったい' },
              { text: 'ここ' },
              { text: '行っとけ！', reading: 'いっとけ！', parts: [{ text: '行', reading: 'い' }, { text: 'っとけ！' }] },
              { text: 'って' },
              { text: '場所', reading: 'ばしょ' },
              { text: 'どこや？' },
            ],
            `If I visited ${city}, what’s the one place you’d tell me I absolutely have to check out?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'ja_osa_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              ...citySegs,
              { text: 'で「' },
              ...headlineSegs,
              { text: '」って' },
              { text: 'ほんまなん？' },
              { text: 'めっちゃ' },
              { text: '面白そう', reading: 'おもしろそう', parts: [{ text: '面白', reading: 'おもしろ' }, { text: 'そう' }] },
              { text: 'やん！' },
            ],
            `Is "${topHeadline}" really happening in ${city}? That sounds super interesting!`,
          ),
        });
      }
      break;

    case 'ja-KYU':
      options.push(
        {
          id: 'ja_kyu_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  ...citySegs,
                  { text: 'は' },
                  { text: '今', reading: 'いま' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」げなね！' },
                  { text: 'そっちは' },
                  { text: '過ごしやすか？', reading: 'すごしやすか？', parts: [{ text: '過', reading: 'す' }, { text: 'ごしやすか？' }] },
                ]
              : [
                  ...citySegs,
                  { text: 'で' },
                  { text: '一番', reading: 'いちばん' },
                  { text: '好いとう', reading: 'すいとう', parts: [{ text: '好', reading: 'す' }, { text: 'いとう' }] },
                  { text: '場所', reading: 'ばしょ' },
                  { text: 'って' },
                  { text: 'どこ？' },
                ],
            weather
              ? `I heard it’s ${weather} in ${city} right now! Is the weather feeling comfortable over there?`
              : `What’s your favorite spot in ${city}?`,
          ),
        },
        {
          id: 'ja_kyu_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              ...citySegs,
              { text: 'の' },
              { text: '名物', reading: 'めいぶつ' },
              { text: 'とか' },
              { text: 'よく' },
              { text: '行く', reading: 'いく', parts: [{ text: '行', reading: 'い' }, { text: 'く' }] },
              { text: 'お店', reading: 'おみせ', parts: [{ text: 'お' }, { text: '店', reading: 'みせ' }] },
              { text: '、' },
              { text: 'ばり' },
              { text: '気になる', reading: 'きになる', parts: [{ text: '気', reading: 'き' }, { text: 'になる' }] },
              { text: 'けん' },
              { text: '教えて！', reading: 'おしえて！', parts: [{ text: '教', reading: 'おし' }, { text: 'えて！' }] },
            ],
            `I’m super curious about local specialties or your go-to spots in ${city} — tell me about them!`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'ja_kyu_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              ...citySegs,
              { text: 'で「' },
              ...headlineSegs,
              { text: '」って' },
              { text: '話題', reading: 'わだい' },
              { text: 'になっとう？' },
              { text: 'よか' },
              { text: '話', reading: 'はなし' },
              { text: 'やね！' },
            ],
            `Is "${topHeadline}" making the rounds in ${city}? Sounds like a fun story!`,
          ),
        });
      }
      break;

    case 'zh-TW':
      options.push(
        {
          id: 'zh_tw_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  { text: '聽說', reading: 'tīngshuō' },
                  ...citySegs,
                  { text: '現在', reading: 'xiànzài' },
                  { text: '天氣', reading: 'tiānqì' },
                  { text: '是', reading: 'shì' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」耶', reading: 'ye' },
                  { text: '！' },
                  { text: '這種', reading: 'zhèzhǒng' },
                  { text: '天氣', reading: 'tiānqì' },
                  { text: '你', reading: 'nǐ' },
                  { text: '最', reading: 'zuì' },
                  { text: '喜歡', reading: 'xǐhuān' },
                  { text: '做', reading: 'zuò' },
                  { text: '什麼', reading: 'shénme' },
                  { text: '？' },
                ]
              : [
                  ...citySegs,
                  { text: '最近', reading: 'zuìjìn' },
                  { text: '天氣', reading: 'tiānqì' },
                  { text: '舒服', reading: 'shūfu' },
                  { text: '嗎', reading: 'ma' },
                  { text: '？' },
                  { text: '你', reading: 'nǐ' },
                  { text: '平常', reading: 'píngcháng' },
                  { text: '喜歡', reading: 'xǐhuān' },
                  { text: '去', reading: 'qù' },
                  { text: '附近', reading: 'fùjìn' },
                  { text: '哪裡', reading: 'nǎlǐ' },
                  { text: '逛逛', reading: 'guàngguang' },
                  { text: '？' },
                ],
            weather
              ? `I heard the weather in ${city} is ${weather} right now! What do you love doing on days like this?`
              : `Has the weather in ${city} been comfortable lately? Where do you like to stroll nearby?`,
          ),
        },
        {
          id: 'zh_tw_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '如果', reading: 'rúguǒ' },
              { text: '我', reading: 'wǒ' },
              { text: '去', reading: 'qù' },
              ...citySegs,
              { text: '玩', reading: 'wán' },
              { text: '，' },
              { text: '你', reading: 'nǐ' },
              { text: '第一個', reading: 'dìyīgè' },
              { text: '會', reading: 'huì' },
              { text: '帶', reading: 'dài' },
              { text: '我', reading: 'wǒ' },
              { text: '去', reading: 'qù' },
              { text: '吃', reading: 'chī' },
              { text: '什麼', reading: 'shénme' },
              { text: '或', reading: 'huò' },
              { text: '逛', reading: 'guàng' },
              { text: '哪裡', reading: 'nǎlǐ' },
              { text: '呀', reading: 'ya' },
              { text: '？' },
            ],
            `If I visited ${city}, where would you take me to eat or explore first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'zh_tw_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '我', reading: 'wǒ' },
              { text: '看到', reading: 'kàndào' },
              ...citySegs,
              { text: '這邊', reading: 'zhèbiān' },
              { text: '有', reading: 'yǒu' },
              { text: '個', reading: 'gè' },
              { text: '消息', reading: 'xiāoxí' },
              { text: '：' },
              ...headlineSegs,
              { text: '。' },
              { text: '你', reading: 'nǐ' },
              { text: '有', reading: 'yǒu' },
              { text: '聽說', reading: 'tīngshuō' },
              { text: '嗎', reading: 'ma' },
              { text: '？' },
            ],
            `I saw a local buzz from ${city}: "${topHeadline}". Have you heard about it?`,
          ),
        });
      }
      break;

    case 'yue':
      options.push(
        {
          id: 'yue_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  { text: '聽講', reading: 'teng1 gong2' },
                  ...citySegs,
                  { text: '而家', reading: 'ji4 gaa1' },
                  { text: '天氣', reading: 'tin1 hei3' },
                  { text: '係', reading: 'hai6' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」喎', reading: 'wo3' },
                  { text: '！' },
                  { text: '呢種', reading: 'ni1 zung2' },
                  { text: '天氣', reading: 'tin1 hei3' },
                  { text: '你', reading: 'nei5' },
                  { text: '最想', reading: 'zeoi3 soeng2' },
                  { text: '做咩', reading: 'zou6 me1' },
                  { text: '呀', reading: 'aa3' },
                  { text: '？' },
                ]
              : [
                  ...citySegs,
                  { text: '嗰邊', reading: 'go2 bin1' },
                  { text: '今日', reading: 'gam1 jat6' },
                  { text: '點呀', reading: 'dim2 aa3' },
                  { text: '？' },
                  { text: '附近', reading: 'fu6 gan6' },
                  { text: '有冇', reading: 'jau5 mou5' },
                  { text: '咩', reading: 'me1' },
                  { text: '正嘢', reading: 'zeng3 je5' },
                  { text: '推介', reading: 'teoi1 gaai3' },
                  { text: '？' },
                ],
            weather
              ? `Heard it’s ${weather} over in ${city} right now! What do you feel like doing in weather like this?`
              : `How’s it going over in ${city} today? Any awesome local spots to recommend?`,
          ),
        },
        {
          id: 'yue_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '如果', reading: 'jyu4 gwo2' },
              { text: '我', reading: 'ngo5' },
              { text: '飛去', reading: 'fei1 heoi3' },
              ...citySegs,
              { text: '搵你', reading: 'wan2 nei5' },
              { text: '，' },
              { text: '你', reading: 'nei5' },
              { text: '會', reading: 'wui5' },
              { text: '帶', reading: 'daai3' },
              { text: '我', reading: 'ngo5' },
              { text: '去', reading: 'heoi3' },
              { text: '邊度', reading: 'bin1 dou6' },
              { text: '食好西', reading: 'sik6 hou2 sai1' },
              { text: '先', reading: 'sin1' },
              { text: '呀', reading: 'aa3' },
              { text: '？' },
            ],
            `If I flew over to ${city} to visit you, where would you take me for great food first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'yue_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '見倒', reading: 'gin3 dou2' },
              ...citySegs,
              { text: '有單', reading: 'jau5 daan1' },
              { text: '新聞', reading: 'san1 man4' },
              { text: '：' },
              ...headlineSegs,
              { text: '。' },
              { text: '你', reading: 'nei5' },
              { text: '有冇', reading: 'jau5 mou5' },
              { text: '留意到', reading: 'lau4 ji3 dou2' },
              { text: '呀', reading: 'aa3' },
              { text: '？' },
            ],
            `Spotted a story from ${city}: "${topHeadline}". Did you catch that?`,
          ),
        });
      }
      break;

    case 'zh-CL':
      options.push(
        {
          id: 'zh_cl_local_weather',
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  { text: '聞君', reading: 'wén jūn' },
                  { text: '所居', reading: 'suǒjū' },
                  ...citySegs,
                  { text: '今正', reading: 'jīn zhèng' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」' },
                  { text: '，' },
                  { text: '如此', reading: 'rúcǐ' },
                  { text: '天色', reading: 'tiānsè' },
                  { text: '，' },
                  { text: '君', reading: 'jūn' },
                  { text: '欲', reading: 'yù' },
                  { text: '如何', reading: 'rúhé' },
                  { text: '消遣', reading: 'xiāoqiǎn' },
                  { text: '？' },
                ]
              : [
                  { text: '久聞', reading: 'jiǔwén' },
                  ...citySegs,
                  { text: '風物', reading: 'fēngwù' },
                  { text: '甚佳', reading: 'shèn jiā' },
                  { text: '，' },
                  { text: '不知', reading: 'bùzhī' },
                  { text: '當地', reading: 'dāngdì' },
                  { text: '可有', reading: 'kěyǒu' },
                  { text: '佳景', reading: 'jiājǐng' },
                  { text: '可賞', reading: 'kě shǎng' },
                  { text: '？' },
                ],
            weather
              ? `I hear it is ${weather} in ${city} just now. Beneath such skies, how do you wish to pass the time?`
              : `I have long heard of the charm of ${city}. What fine scenery or sights do you treasure there?`,
          ),
        },
        {
          id: 'zh_cl_local_spot',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '倘若', reading: 'tǎngruò' },
              { text: '墨卿', reading: 'Mòqīng' },
              { text: '遠訪', reading: 'yuǎnfǎng' },
              ...citySegs,
              { text: '，' },
              { text: '閣下', reading: 'géxià' },
              { text: '首推', reading: 'shǒutuī' },
              { text: '何處', reading: 'héchù' },
              { text: '一遊', reading: 'yìyóu' },
              { text: '？' },
            ],
            `If Moqing were to travel afar to visit ${city}, which place would you recommend first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'zh_cl_local_headline',
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '近聞', reading: 'jìnwén' },
              ...citySegs,
              { text: '有', reading: 'yǒu' },
              { text: '一事', reading: 'yíshì' },
              { text: '：' },
              ...headlineSegs,
              { text: '。' },
              { text: '不知', reading: 'bùzhī' },
              { text: '閣下', reading: 'géxià' },
              { text: '意下如何', reading: 'yìxià rúhé' },
              { text: '？' },
            ],
            `I recently heard talk in ${city}: "${topHeadline}". What are your thoughts on this?`,
          ),
        });
      }
      break;

    case 'zh-HEN':
    case 'zh-LM':
    case 'zh-DJ':
      options.push(
        {
          id: `${language}_local_weather`,
          topic: 'local',
          message: makePenpalOpener(
            weather
              ? [
                  { text: '听说', reading: 'tīngshuō' },
                  ...citySegs,
                  { text: '现在', reading: 'xiànzài' },
                  { text: '天气', reading: 'tiānqì' },
                  { text: '是', reading: 'shì' },
                  { text: '「' },
                  ...weatherSegs,
                  { text: '」' },
                  { text: '！' },
                  { text: '这', reading: 'zhè' },
                  { text: '天儿', reading: 'tiānr' },
                  { text: '你', reading: 'nǐ' },
                  { text: '打算', reading: 'dǎsuàn' },
                  { text: '出去', reading: 'chūqù' },
                  { text: '转转', reading: 'zhuànzhuan' },
                  { text: '还是', reading: 'háishì' },
                  { text: '宅家', reading: 'zháijiā' },
                  { text: '？' },
                ]
              : [
                  ...citySegs,
                  { text: '那边儿', reading: 'nàbiānr' },
                  { text: '今天', reading: 'jīntiān' },
                  { text: '咋样', reading: 'zǎyàng' },
                  { text: '？' },
                  { text: '有啥', reading: 'yǒu shá' },
                  { text: '好玩儿', reading: 'hǎowánr' },
                  { text: '的', reading: 'de' },
                  { text: '地儿', reading: 'dìr' },
                  { text: '聊聊', reading: 'liáoliao' },
                  { text: '！' },
                ],
            weather
              ? `Heard it’s ${weather} in ${city} right now! Planning to head out or chill at home in this weather?`
              : `How’s it going over in ${city} today? Tell me about a fun local spot!`,
          ),
        },
        {
          id: `${language}_local_spot`,
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '要是', reading: 'yàoshi' },
              { text: '去', reading: 'qù' },
              ...citySegs,
              { text: '找你', reading: 'zhǎonǐ' },
              { text: '玩儿', reading: 'wánr' },
              { text: '，' },
              { text: '你', reading: 'nǐ' },
              { text: '头一个', reading: 'tóuyīgè' },
              { text: '带我', reading: 'dàiwǒ' },
              { text: '逛', reading: 'guàng' },
              { text: '哪儿', reading: 'nǎr' },
              { text: '？' },
            ],
            `If I came to hang out with you in ${city}, where would you take me first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: `${language}_local_headline`,
          topic: 'local',
          message: makePenpalOpener(
            [
              { text: '刚', reading: 'gāng' },
              { text: '刷到', reading: 'shuādào' },
              ...citySegs,
              { text: '的', reading: 'de' },
              { text: '新鲜事儿', reading: 'xīnxiān shìr' },
              { text: '：' },
              ...headlineSegs,
              { text: '。' },
              { text: '你', reading: 'nǐ' },
              { text: '听说了', reading: 'tīngshuō le' },
              { text: '没', reading: 'méi' },
              { text: '？' },
            ],
            `Just saw some local buzz from ${city}: "${topHeadline}". Have you heard about it?`,
          ),
        });
      }
      break;

    case 'fr':
      options.push(
        {
          id: 'fr_local_weather',
          topic: 'local',
          message: makeWordOpener(
            weather
              ? `Il paraît qu’il fait « ${weather} » à ${city} en ce moment ! Par un temps pareil, tu préfères sortir ou rester au chaud ?`
              : `Comment est l’ambiance à ${city} ce ${timeOfDay === 'evening' || timeOfDay === 'late night' ? 'soir' : 'jour'} ? Tu as un coin préféré dans le quartier ?`,
            weather
              ? `I hear it’s ${weather} in ${city} right now! In weather like that, do you prefer heading out or staying cozy?`
              : `How’s the vibe in ${city}? Do you have a favorite spot in your neighborhood?`,
          ),
        },
        {
          id: 'fr_local_spot',
          topic: 'local',
          message: makeWordOpener(
            `Si je débarquais à ${city} pour un week-end, quel serait le premier endroit où tu m’emmènerais ?`,
            `If I showed up in ${city} for a weekend, what’s the first place you’d take me?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'fr_local_headline',
          topic: 'local',
          message: makeWordOpener(
            `J’ai vu passer une actu locale à ${city} : « ${topHeadline} ». Tu en as entendu parler ?`,
            `I saw a local story from ${city}: "${topHeadline}". Have you heard about it?`,
          ),
        });
      }
      break;

    case 'ko':
      options.push(
        {
          id: 'ko_local_weather',
          topic: 'local',
          message: makeWordOpener(
            weather
              ? `${city} 쪽은 지금 '${weather}' 날씨라고 들었어요! 이런 날에는 보통 뭐 하면서 보내요?`
              : `${city} 분위기는 오늘 어때요? 그 동네에서 제일 좋아하는 곳 있어요?`,
            weather
              ? `I heard it’s ${weather} over in ${city} right now! How do you usually spend a day like this?`
              : `How’s the vibe in ${city} today? Do you have a favorite spot around town?`,
          ),
        },
        {
          id: 'ko_local_spot',
          topic: 'local',
          message: makeWordOpener(
            `만약 제가 ${city}에 놀러 가면 제일 먼저 어디로 데려가 줄 거예요?`,
            `If I came to visit ${city}, where would you take me first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'ko_local_headline',
          topic: 'local',
          message: makeWordOpener(
            `${city} 소식 중에 '${topHeadline}' 봤어요! 거기서도 화제예요?`,
            `I saw "${topHeadline}" in ${city} news! Are people talking about it there?`,
          ),
        });
      }
      break;

    case 'es':
      options.push(
        {
          id: 'es_local_weather',
          topic: 'local',
          message: makeWordOpener(
            weather
              ? `¡Me enteré que ahorita en ${city} está "${weather}"! ¿Con un clima así qué se te antoja hacer o comer?`
              : `¿Cómo anda el ambiente por ${city} hoy? ¿Cuál es tu lugar favorito para pasar el rato allá?`,
            weather
              ? `I heard it’s ${weather} in ${city} right now! What do you feel like doing or eating in weather like that?`
              : `How’s the vibe around ${city} today? What’s your favorite local hangout spot?`,
          ),
        },
        {
          id: 'es_local_spot',
          topic: 'local',
          message: makeWordOpener(
            `Si fuera de visita a ${city} este fin de semana, ¿a dónde me llevarías primero?`,
            `If I visited ${city} this weekend, where would you take me first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'es_local_headline',
          topic: 'local',
          message: makeWordOpener(
            `Vi que por ${city} anda sonando esto: "${topHeadline}". ¿Ya habías escuchado de eso?`,
            `I saw this making the rounds in ${city}: "${topHeadline}". Have you heard about it?`,
          ),
        });
      }
      break;

    case 'de':
      options.push(
        {
          id: 'de_local_weather',
          topic: 'local',
          message: makeWordOpener(
            weather
              ? `Bei dir in ${city} ist gerade „${weather}“, oder? Bist du bei dem Wetter lieber draußen unterwegs oder machst du es dir gemütlich?`
              : `Wie ist die Stimmung heute in ${city}? Hast du dort einen Lieblingsplatz für entspannte Tage?`,
            weather
              ? `It’s ${weather} in ${city} right now, right? In that weather, do you prefer being outside or getting cozy?`
              : `How’s the mood in ${city} today? Do you have a favorite spot there for relaxed days?`,
          ),
        },
        {
          id: 'de_local_spot',
          topic: 'local',
          message: makeWordOpener(
            `Wenn ich dich mal in ${city} besuchen würde — wohin würdest du mich als Erstes mitnehmen?`,
            `If I came to visit you in ${city}, where would you take me first?`,
          ),
        },
      );
      if (topHeadline) {
        options.push({
          id: 'de_local_headline',
          topic: 'local',
          message: makeWordOpener(
            `Ich hab gerade was Lokales aus ${city} gesehen: „${topHeadline}“. Hast du davon schon gehört?`,
            `I just spotted a local story from ${city}: "${topHeadline}". Have you heard about it?`,
          ),
        });
      }
      break;

    default: {
      // All 7 English regional personas (`en-US`, `en-GB`, `en-CAJ`, `en-TX`, `en-VAL`, `en-STR`, `en-MOB`)
      const weatherLine: Record<string, string> = {
        'en-US': weather
          ? `Hey! Looks like it’s ${weather} over in ${city} this ${timeOfDay} — makes you wanna get out for a walk or stay cozy inside?`
          : `Hey! How’s ${city} treating you this ${timeOfDay}? Got a go-to neighborhood spot you’ve been loving lately?`,
        'en-GB': weather
          ? `Right then — I hear it’s ${weather} over in ${city} this ${timeOfDay}! Proper stay-in weather, or are you braving the streets?`
          : `How’s life in ${city} this ${timeOfDay}? What’s your favourite local spot for a relaxed afternoon?`,
        'en-CAJ': weather
          ? `Hey cher, looks like it’s ${weather} over in ${city} this ${timeOfDay}! What kind of trouble you gettin’ into on a day like that?`
          : `How’s ${city} treatin’ you this ${timeOfDay}, cher? Got a favorite local spot you like to pass a good time at?`,
        'en-TX': weather
          ? `Howdy! Heard it’s ${weather} over in ${city} this ${timeOfDay} — good weather for gettin’ outside or kickin’ back indoors?`
          : `Howdy! How’s ${city} treatin’ y’all this ${timeOfDay}? Where’s your favorite spot around town to unwind?`,
        'en-VAL': weather
          ? `Wait, it’s literally ${weather} in ${city} right now?! Okay, is that totally cozy stay-in weather or cute walk-around weather for you?`
          : `Hiii! How’s the vibe in ${city} this ${timeOfDay}? Like, what’s your favorite local spot over there?`,
        'en-STR': weather
          ? `Yo, heard it’s ${weather} out in ${city} this ${timeOfDay} — what’s the move on a day like that?`
          : `Yo, how’s ${city} lookin’ this ${timeOfDay}? What’s your go-to spot around the neighborhood?`,
        'en-MOB': weather
          ? `Hey, word is it’s ${weather} over in ${city} this ${timeOfDay} — tell me, you steppin’ out or keepin’ it cozy inside?`
          : `Hey, how’s ${city} treatin’ ya this ${timeOfDay}? Gimme the best local spot in town — no tourist traps!`,
      };

      const spotLine: Record<string, string> = {
        'en-US': `If I flew into ${city} for one afternoon, where’s the very first spot you’re taking me?`,
        'en-GB': `Suppose I popped over to ${city} for the weekend — what’s the first local gem you’d show me?`,
        'en-CAJ': `Say, if I drove over to ${city} this weekend, where’s the first place we gotta eat or hang out, yeah?`,
        'en-TX': `Suppose I rolled into ${city} with a free afternoon — where’s the first local spot y’all would take me?`,
        'en-VAL': `Okay imagine I’m visiting ${city} for one day — what’s the #1 spot we literally have to hit first?`,
        'en-STR': `If I pulled up to ${city} for the weekend, where’s the first local spot we hittin’ up?`,
        'en-MOB': `Suppose I’m visitin’ ${city} tonight — where’s the one neighborhood spot everybody in the know goes?`,
      };

      const wText = weatherLine[language] ?? weatherLine['en-US'];
      const sText = spotLine[language] ?? spotLine['en-US'];

      options.push(
        {
          id: `${language}_local_weather`,
          topic: 'local',
          message: makeWordOpener(wText, wText),
        },
        {
          id: `${language}_local_spot`,
          topic: 'local',
          message: makeWordOpener(sText, sText),
        },
      );

      if (topHeadline) {
        const hText =
          language === 'en-VAL'
            ? `Wait, I just saw "${topHeadline}" buzzing around ${city} — have you heard about that?!`
            : language === 'en-TX'
              ? `Just caught word about "${topHeadline}" over in ${city} — y’all heard folks talkin’ about that?`
              : language === 'en-GB'
                ? `Spotted "${topHeadline}" making the rounds in ${city} — have people been chatting about that near you?`
                : language === 'en-MOB'
                  ? `Hey, I heard "${topHeadline}" is the talk of ${city} — what’s your take on it?`
                  : `I just saw "${topHeadline}" popping up around ${city} — have you heard about that?`;
        options.push({
          id: `${language}_local_headline`,
          topic: 'local',
          message: makeWordOpener(hText, hText),
        });
      }
      if (secondHeadline) {
        const h2Text = `Also saw "${secondHeadline}" in ${city} — sounds like there’s plenty going on around town!`;
        options.push({
          id: `${language}_local_headline_2`,
          topic: 'local',
          message: makeWordOpener(h2Text, h2Text),
        });
      }
      break;
    }
  }

  return options;
}

/**
 * Picks a location-informed starter option for `language` when `localContext` is available,
 * avoiding any starter text listed in `excludeTexts` and preferring topics not in `excludeTopics`.
 * Returns `null` if `localContext` has no city.
 */
export function pickOfflineLocalStarterGreeting(
  language: LanguageCode,
  localContext: LocalContextSnapshot | null | undefined,
  excludeTexts: readonly string[] = [],
  randomFn: () => number = Math.random,
  now: Date = new Date(),
  excludeTopics: readonly StarterGreetingTopic[] = [],
): StarterGreetingOption | null {
  if (!localContext?.city?.trim()) return null;
  const options = buildOfflineLocalStarterOptions(language, localContext, now);
  if (options.length === 0) return null;

  const excludedTextSet = new Set(
    excludeTexts.map((t) => t.trim()).filter((t) => t.length > 0),
  );
  const excludedTopicSet = new Set(excludeTopics);
  const freshTextPool = options.filter((opt) => !excludedTextSet.has(opt.message.text.trim()));
  const freshTopicAndTextPool = freshTextPool.filter((opt) => !excludedTopicSet.has(opt.topic));

  const candidates =
    freshTopicAndTextPool.length > 0
      ? freshTopicAndTextPool
      : freshTextPool.length > 0
        ? freshTextPool
        : options.filter((opt) => opt.message.text.trim() !== (excludeTexts[0]?.trim() ?? ''));

  const pool = candidates.length > 0 ? candidates : options;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * pool.length);
  return pool[idx] ?? pool[0];
}

/**
 * Picks a diverse starter greeting from the FULL blended pool for `language`:
 * - Always includes all 5 general starters (`welcome`, `media`, `weekend`, `moment`, `travel`)
 * - When `localContext` has a city, blends in subtle weather (without naming the city), broader
 *   state/region roots, hobbies, and occasional city/headline openers — so location acts as a
 *   natural hint rather than the only topic across all 21 penpals!
 * Strongly avoids repeating texts in `excludeTexts` and recent topic shapes in `excludeTopics`.
 */
export function pickVariedStarterGreeting(
  language: LanguageCode,
  options?: {
    localContext?: LocalContextSnapshot | null;
    excludeTexts?: readonly string[];
    excludeTopics?: readonly StarterGreetingTopic[];
    randomFn?: () => number;
    now?: Date;
  },
): StarterGreetingOption {
  const randomFn = options?.randomFn ?? Math.random;
  const now = options?.now ?? new Date();
  const excludeTexts = options?.excludeTexts ?? [];
  const excludeTopics = options?.excludeTopics ?? [];

  const general = getStarterGreetingsForLanguage(language);
  const local = options?.localContext?.city?.trim()
    ? buildOfflineLocalStarterOptions(language, options.localContext, now)
    : [];
  const combined = [...general, ...local];

  const excludedTextSet = new Set(
    excludeTexts.map((t) => t.trim()).filter((t) => t.length > 0),
  );
  const excludedTopicSet = new Set(excludeTopics);

  const freshTextPool = combined.filter((opt) => !excludedTextSet.has(opt.message.text.trim()));
  const freshTopicAndTextPool = freshTextPool.filter((opt) => !excludedTopicSet.has(opt.topic));

  const candidates =
    freshTopicAndTextPool.length > 0
      ? freshTopicAndTextPool
      : freshTextPool.length > 0
        ? freshTextPool
        : combined.filter((opt) => opt.message.text.trim() !== (excludeTexts[0]?.trim() ?? ''));

  const pool = candidates.length > 0 ? candidates : combined;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * pool.length);
  return pool[idx] ?? pool[0];
}
