import { wordTokenSegments } from '@/languages/helpers';
import { getLanguagePack } from '@/languages/registry';
import type { LanguageCode, TextSegment, TurnMessage } from '@/types/penpal';

export interface StarterGreetingOption {
  id: string;
  topic: 'welcome' | 'media' | 'weekend' | 'moment' | 'travel';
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
