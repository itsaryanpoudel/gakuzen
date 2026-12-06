/**
 * Easy JLPT N5 words shown on the loading screen ("Learn while you wait").
 * kana = reading, word = how it is written, en / ne = meaning (the Japanese
 * interface shows the English meaning).
 */
export interface LoadingWord {
  word: string
  kana: string
  en: string
  ne: string
}

export const LOADING_WORDS: LoadingWord[] = [
  { word: '猫', kana: 'ねこ', en: 'cat', ne: 'बिरालो' },
  { word: '犬', kana: 'いぬ', en: 'dog', ne: 'कुकुर' },
  { word: '水', kana: 'みず', en: 'water', ne: 'पानी' },
  { word: '山', kana: 'やま', en: 'mountain', ne: 'पहाड' },
  { word: '川', kana: 'かわ', en: 'river', ne: 'नदी' },
  { word: '花', kana: 'はな', en: 'flower', ne: 'फूल' },
  { word: '本', kana: 'ほん', en: 'book', ne: 'किताब' },
  { word: '学校', kana: 'がっこう', en: 'school', ne: 'विद्यालय' },
  { word: '先生', kana: 'せんせい', en: 'teacher', ne: 'शिक्षक' },
  { word: '友達', kana: 'ともだち', en: 'friend', ne: 'साथी' },
  { word: '雨', kana: 'あめ', en: 'rain', ne: 'वर्षा' },
  { word: '空', kana: 'そら', en: 'sky', ne: 'आकाश' },
  { word: '朝', kana: 'あさ', en: 'morning', ne: 'बिहान' },
  { word: '夜', kana: 'よる', en: 'night', ne: 'रात' },
  { word: '駅', kana: 'えき', en: 'station', ne: 'स्टेसन' },
  { word: '電車', kana: 'でんしゃ', en: 'train', ne: 'रेल' },
  { word: '時間', kana: 'じかん', en: 'time', ne: 'समय' },
  { word: '毎日', kana: 'まいにち', en: 'every day', ne: 'हरेक दिन' },
  { word: '勉強', kana: 'べんきょう', en: 'study', ne: 'पढाइ' },
  { word: '名前', kana: 'なまえ', en: 'name', ne: 'नाम' },
  { word: '食べる', kana: 'たべる', en: 'to eat', ne: 'खानु' },
  { word: '飲む', kana: 'のむ', en: 'to drink', ne: 'पिउनु' },
  { word: '読む', kana: 'よむ', en: 'to read', ne: 'पढ्नु' },
  { word: '書く', kana: 'かく', en: 'to write', ne: 'लेख्नु' },
  { word: '大きい', kana: 'おおきい', en: 'big', ne: 'ठूलो' },
  { word: '小さい', kana: 'ちいさい', en: 'small', ne: 'सानो' },
  { word: '新しい', kana: 'あたらしい', en: 'new', ne: 'नयाँ' },
  { word: '元気', kana: 'げんき', en: 'well, healthy', ne: 'सन्चो, स्वस्थ' },
  { word: '日本語', kana: 'にほんご', en: 'Japanese (language)', ne: 'जापानी भाषा' },
  { word: '頑張って', kana: 'がんばって', en: 'do your best!', ne: 'मेहनत गर्नुहोस्!' },
]
