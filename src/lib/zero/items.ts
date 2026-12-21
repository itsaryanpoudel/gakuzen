// Japanese Zero Course, part 2 (lessons 22–50): the words, numbers, kanji
// and sentences. Everything here is the same in every site language; the
// meanings (en/ja/ne) are in text2-<lang>.ts under the same id.
//
// Item: id = what is shown (Japanese), ro = romaji. lit = a meaning that
// needs no translation ("7", "¥500", "3:30"). Kanji: kana = the reading
// asked in "how do you read it?" questions, alt = every reading shown on
// the card, big = the character shown when the id has extra kana (大きい).
// Particles are written 〜を so they never clash with a number (に = 2).
//
// Sentence: written with [brackets] around the missing part of a
// "fill the gap" question, and small spaces between words to help
// beginners (real Japanese has no spaces). wrong = the other choices.

export interface Item {
  id: string
  ro: string
  pic?: string
  lit?: string
  kana?: string
  alt?: string
  big?: string
  /** what the voice reads, when it isn't the id (particles: 〜は → わ) */
  say?: string
}

export interface Sent {
  id: string
  before: string
  blank: string
  after: string
  ro: string
  wrong: string[]
}

const w = (id: string, ro: string, pic?: string): Item => ({ id, ro, pic })
const num = (id: string, ro: string, lit: string): Item => ({ id, ro, lit })
const kj = (id: string, kana: string, ro: string, o: Partial<Item> = {}): Item => ({ id, kana, ro, ...o })

const LIST: Item[] = [
  // ---- 22 greetings ----
  w('おはようございます', 'ohayou gozaimasu', '🌅'),
  w('こんにちは', 'konnichiwa', '☀️'),
  w('こんばんは', 'konbanwa', '🌙'),
  w('おやすみなさい', 'oyasuminasai', '😴'),
  w('ありがとうございます', 'arigatou gozaimasu', '🙏'),
  w('すみません', 'sumimasen', '🙇'),
  w('さようなら', 'sayounara', '👋'),
  w('いただきます', 'itadakimasu', '🥢'),
  w('はい', 'hai', '⭕'),
  w('いいえ', 'iie', '❌'),
  // ---- 23 introducing yourself ----
  w('はじめまして', 'hajimemashite', '🤝'),
  w('よろしくおねがいします', 'yoroshiku onegaishimasu', '😊'),
  w('わたし', 'watashi', '🙋'),
  w('あなた', 'anata', '🫵'),
  w('なまえ', 'namae', '📛'),
  w('がくせい', 'gakusei', '🎒'),
  w('かいしゃいん', 'kaishain', '💼'),
  w('ともだち', 'tomodachi', '🧑‍🤝‍🧑'),
  w('にほん', 'nihon', '🇯🇵'),
  w('ネパール', 'nepaaru', '🇳🇵'),
  w('にほんじん', 'nihonjin', '🗾'),
  w('ネパールじん', 'nepaarujin', '🏔️'),
  // ---- 24 family ----
  w('かぞく', 'kazoku', '👨‍👩‍👧‍👦'),
  w('ちち', 'chichi', '👨'),
  w('はは', 'haha', '👩'),
  w('あに', 'ani', '🧑'),
  w('あね', 'ane', '👩‍🦰'),
  w('おとうと', 'otouto', '👦'),
  w('いもうと', 'imouto', '👧'),
  w('おっと', 'otto', '🤵'),
  w('つま', 'tsuma', '👰'),
  w('こども', 'kodomo', '🧒'),
  // ---- 25 food and drink ----
  w('ごはん', 'gohan', '🍚'),
  w('あさごはん', 'asagohan', '🍳'),
  w('ひるごはん', 'hirugohan', '🍱'),
  w('ばんごはん', 'bangohan', '🍲'),
  w('パン', 'pan', '🍞'),
  w('たまご', 'tamago', '🥚'),
  w('やさい', 'yasai', '🥦'),
  w('くだもの', 'kudamono', '🍇'),
  w('にく', 'niku', '🍖'),
  w('さかな', 'sakana', '🐟'),
  w('みず', 'mizu', '💧'),
  w('おちゃ', 'ocha', '🍵'),
  w('ぎゅうにゅう', 'gyuunyuu', '🥛'),
  w('おいしい', 'oishii', '😋'),
  // ---- 26 things and places ----
  w('ほん', 'hon', '📕'),
  w('かばん', 'kaban', '👜'),
  w('けいたい', 'keitai', '📱'),
  w('かぎ', 'kagi', '🔑'),
  w('くつ', 'kutsu', '👟'),
  w('とけい', 'tokei', '⌚'),
  w('いえ', 'ie', '🏠'),
  w('えき', 'eki', '🚉'),
  w('がっこう', 'gakkou', '🏫'),
  w('びょういん', 'byouin', '🏥'),
  w('ぎんこう', 'ginkou', '🏦'),
  w('トイレ', 'toire', '🚻'),
  w('コンビニ', 'konbini', '🏪'),
  w('スーパー', 'suupaa', '🛒'),
  // ---- 27 colours and describing words ----
  w('あか', 'aka', '🔴'),
  w('あお', 'ao', '🔵'),
  w('しろ', 'shiro', '⚪'),
  w('くろ', 'kuro', '⚫'),
  w('きいろ', 'kiiro', '🟡'),
  w('みどり', 'midori', '🟢'),
  w('おおきい', 'ookii', '🐘'),
  w('ちいさい', 'chiisai', '🐜'),
  w('あたらしい', 'atarashii', '✨'),
  w('ふるい', 'furui', '🏚️'),
  w('たかい', 'takai', '💎'),
  w('やすい', 'yasui', '🏷️'),
  w('あつい', 'atsui', '🥵'),
  w('さむい', 'samui', '🥶'),
  // ---- 29 numbers 1–10 ----
  num('ゼロ', 'zero', '0'),
  num('いち', 'ichi', '1'),
  num('に', 'ni', '2'),
  num('さん', 'san', '3'),
  num('よん', 'yon', '4'),
  num('ご', 'go', '5'),
  num('ろく', 'roku', '6'),
  num('なな', 'nana', '7'),
  num('はち', 'hachi', '8'),
  num('きゅう', 'kyuu', '9'),
  num('じゅう', 'juu', '10'),
  num('じゅういち', 'juuichi', '11'),
  num('にじゅう', 'nijuu', '20'),
  num('さんじゅうご', 'sanjuugo', '35'),
  // ---- 30 big numbers ----
  num('ひゃく', 'hyaku', '100'),
  num('にひゃく', 'nihyaku', '200'),
  num('さんびゃく', 'sanbyaku', '300'),
  num('ごひゃく', 'gohyaku', '500'),
  num('ろっぴゃく', 'roppyaku', '600'),
  num('はっぴゃく', 'happyaku', '800'),
  num('せん', 'sen', '1,000'),
  num('にせん', 'nisen', '2,000'),
  num('さんぜん', 'sanzen', '3,000'),
  num('はっせん', 'hassen', '8,000'),
  num('いちまん', 'ichiman', '10,000'),
  // ---- 31 money ----
  num('じゅうえん', 'juu en', '¥10'),
  num('ごじゅうえん', 'gojuu en', '¥50'),
  num('ひゃくえん', 'hyaku en', '¥100'),
  num('さんびゃくえん', 'sanbyaku en', '¥300'),
  num('ごひゃくえん', 'gohyaku en', '¥500'),
  num('ななひゃくえん', 'nanahyaku en', '¥700'),
  num('せんえん', 'sen en', '¥1,000'),
  num('せんごひゃくえん', 'sengohyaku en', '¥1,500'),
  num('ごせんえん', 'gosen en', '¥5,000'),
  num('いちまんえん', 'ichiman en', '¥10,000'),
  w('いくら', 'ikura', '❓'),
  w('おかね', 'okane', '💴'),
  // ---- 32 days of the week ----
  w('げつようび', 'getsuyoubi', '🌙'),
  w('かようび', 'kayoubi', '🔥'),
  w('すいようび', 'suiyoubi', '💧'),
  w('もくようび', 'mokuyoubi', '🌳'),
  w('きんようび', "kin'youbi", '🪙'),
  w('どようび', 'doyoubi', '🪨'),
  w('にちようび', 'nichiyoubi', '☀️'),
  w('きのう', 'kinou', '⏪'),
  w('きょう', 'kyou', '📍'),
  w('あした', 'ashita', '⏩'),
  w('なんようび', "nan'youbi", '❓'),
  // ---- 33 months and dates ----
  w('いちがつ', 'ichigatsu', '🎍'),
  w('にがつ', 'nigatsu', '💝'),
  w('さんがつ', 'sangatsu', '🎎'),
  w('しがつ', 'shigatsu', '🌸'),
  w('ごがつ', 'gogatsu', '🎏'),
  w('ろくがつ', 'rokugatsu', '☔'),
  w('しちがつ', 'shichigatsu', '🎋'),
  w('はちがつ', 'hachigatsu', '🎆'),
  w('くがつ', 'kugatsu', '🎑'),
  w('じゅうがつ', 'juugatsu', '🎃'),
  w('じゅういちがつ', 'juuichigatsu', '🍁'),
  w('じゅうにがつ', 'juunigatsu', '🎄'),
  w('ついたち', 'tsuitachi', '📅'),
  w('ふつか', 'futsuka', '📅'),
  w('みっか', 'mikka', '📅'),
  w('とおか', 'tooka', '📅'),
  // ---- 34 telling the time ----
  num('いちじ', 'ichiji', '1:00'),
  num('よじ', 'yoji', '4:00'),
  num('しちじ', 'shichiji', '7:00'),
  num('はちじ', 'hachiji', '8:00'),
  num('くじ', 'kuji', '9:00'),
  num('じゅうにじ', 'juuniji', '12:00'),
  num('さんじはん', 'sanji han', '3:30'),
  num('ろくじはん', 'rokuji han', '6:30'),
  w('ごふん', 'gofun', '⏱️'),
  w('じゅっぷん', 'juppun', '⏱️'),
  w('いま', 'ima', '⏰'),
  w('なんじ', 'nanji', '❓'),
  w('ごぜん', 'gozen', '🌅'),
  w('ごご', 'gogo', '🌇'),
  // ---- 36 kanji 一–十 ----
  kj('一', 'いち', 'ichi', { lit: '1' }),
  kj('二', 'に', 'ni', { lit: '2' }),
  kj('三', 'さん', 'san', { lit: '3' }),
  kj('四', 'よん', 'yon', { lit: '4', alt: 'よん・し' }),
  kj('五', 'ご', 'go', { lit: '5' }),
  kj('六', 'ろく', 'roku', { lit: '6' }),
  kj('七', 'なな', 'nana', { lit: '7', alt: 'なな・しち' }),
  kj('八', 'はち', 'hachi', { lit: '8' }),
  kj('九', 'きゅう', 'kyuu', { lit: '9', alt: 'きゅう・く' }),
  kj('十', 'じゅう', 'juu', { lit: '10' }),
  // ---- 37 百 千 万 円 ----
  kj('百', 'ひゃく', 'hyaku', { lit: '100' }),
  kj('千', 'せん', 'sen', { lit: '1,000' }),
  kj('万', 'まん', 'man', { lit: '10,000' }),
  kj('円', 'えん', 'en'),
  kj('三百', 'さんびゃく', 'sanbyaku', { lit: '300' }),
  kj('五千', 'ごせん', 'gosen', { lit: '5,000' }),
  kj('二万', 'にまん', 'niman', { lit: '20,000' }),
  kj('百円', 'ひゃくえん', 'hyaku en', { lit: '¥100' }),
  kj('五百円', 'ごひゃくえん', 'gohyaku en', { lit: '¥500' }),
  kj('千円', 'せんえん', 'sen en', { lit: '¥1,000' }),
  // ---- 38 日 月 火 水 木 金 土 ----
  kj('日', 'にち', 'nichi', { alt: 'ひ・にち' }),
  kj('月', 'げつ', 'getsu', { alt: 'つき・げつ・がつ' }),
  kj('火', 'か', 'ka', { alt: 'ひ・か' }),
  kj('水', 'すい', 'sui', { alt: 'みず・すい' }),
  kj('木', 'もく', 'moku', { alt: 'き・もく' }),
  kj('金', 'きん', 'kin', { alt: 'きん・かね' }),
  kj('土', 'ど', 'do', { alt: 'つち・ど' }),
  kj('月曜日', 'げつようび', 'getsuyoubi'),
  kj('水曜日', 'すいようび', 'suiyoubi'),
  kj('日曜日', 'にちようび', 'nichiyoubi'),
  kj('火曜日', 'かようび', 'kayoubi'),
  kj('木曜日', 'もくようび', 'mokuyoubi'),
  kj('金曜日', 'きんようび', "kin'youbi"),
  kj('土曜日', 'どようび', 'doyoubi'),
  // ---- 39 nature ----
  kj('山', 'やま', 'yama', { alt: 'やま・さん' }),
  kj('川', 'かわ', 'kawa'),
  kj('田', 'た', 'ta', { alt: 'た・だ' }),
  kj('林', 'はやし', 'hayashi'),
  kj('森', 'もり', 'mori'),
  kj('火山', 'かざん', 'kazan'),
  kj('富士山', 'ふじさん', 'fujisan'),
  kj('田中', 'たなか', 'tanaka'),
  // ---- 40 people and the body ----
  kj('人', 'ひと', 'hito', { alt: 'ひと・じん・にん' }),
  kj('口', 'くち', 'kuchi'),
  kj('目', 'め', 'me'),
  kj('手', 'て', 'te'),
  kj('子', 'こ', 'ko'),
  kj('女', 'おんな', 'onna'),
  kj('男', 'おとこ', 'otoko'),
  kj('女の子', 'おんなのこ', 'onna no ko'),
  kj('男の子', 'おとこのこ', 'otoko no ko'),
  kj('三人', 'さんにん', 'sannin'),
  // ---- 41 size and place ----
  kj('大きい', 'おおきい', 'ookii', { big: '大', alt: 'おお・だい' }),
  kj('小さい', 'ちいさい', 'chiisai', { big: '小', alt: 'ちい・しょう' }),
  kj('上', 'うえ', 'ue'),
  kj('下', 'した', 'shita'),
  kj('中', 'なか', 'naka'),
  kj('本', 'ほん', 'hon'),
  kj('日本', 'にほん', 'nihon'),
  kj('大学', 'だいがく', 'daigaku'),
  kj('山の上', 'やまのうえ', 'yama no ue'),
  // ---- 43 これ・それ・あれ ----
  w('これ', 'kore', '👇'),
  w('それ', 'sore', '👉'),
  w('あれ', 'are', '🔭'),
  w('どれ', 'dore', '❓'),
  w('ここ', 'koko', '📍'),
  w('そこ', 'soko', '👉'),
  w('あそこ', 'asoko', '🔭'),
  w('どこ', 'doko', '❓'),
  // ---- 44 〜は〜です ----
  { ...w('〜は', 'wa'), say: 'わ' },
  { ...w('〜です', 'desu'), say: 'です' },
  { ...w('〜じゃないです', 'ja nai desu'), say: 'じゃないです' },
  { ...w('〜の', 'no'), say: 'の' },
  w('せんせい', 'sensei', '🧑‍🏫'),
  // ---- 45 questions ----
  { ...w('〜か', 'ka'), say: 'か' },
  w('なん', 'nan', '❓'),
  w('だれ', 'dare', '🕵️'),
  w('いつ', 'itsu', '📆'),
  w('そうです', 'sou desu', '👍'),
  w('ちがいます', 'chigaimasu', '🙅'),
  // ---- 46 ます verbs ----
  w('たべます', 'tabemasu', '🍽️'),
  w('のみます', 'nomimasu', '🥤'),
  w('いきます', 'ikimasu', '🚶'),
  w('きます', 'kimasu', '🏃'),
  w('かえります', 'kaerimasu', '🏡'),
  w('みます', 'mimasu', '👀'),
  w('よみます', 'yomimasu', '📖'),
  w('かきます', 'kakimasu', '✍️'),
  w('ききます', 'kikimasu', '🎧'),
  w('かいます', 'kaimasu', '🛍️'),
  w('ねます', 'nemasu', '🛌'),
  w('おきます', 'okimasu', '⏰'),
  w('べんきょうします', 'benkyou shimasu', '📚'),
  // ---- 47 を に で と ----
  { ...w('〜を', 'o'), say: 'を' },
  { ...w('〜に', 'ni'), say: 'に' },
  { ...w('〜で', 'de'), say: 'で' },
  { ...w('〜と', 'to'), say: 'と' },
  // ---- 48 ません・ました ----
  w('たべません', 'tabemasen', '🙅'),
  w('たべました', 'tabemashita', '😋'),
  w('のみません', 'nomimasen', '🚫'),
  w('いきました', 'ikimashita', '✅'),
  w('いきませんでした', 'ikimasen deshita', '🏠'),
  w('みました', 'mimashita', '📺'),
  w('まいにち', 'mainichi', '🔁'),
  w('けさ', 'kesa', '🌄'),
]

export const ITEMS: Record<string, Item> = Object.fromEntries(LIST.map((x) => [x.id, x]))

/** "わたし[は] がくせいです。" → before / blank / after. */
function s(marked: string, roMarked: string, wrong: string[]): Sent {
  const m = marked.match(/^(.*)\[(.+)\](.*)$/)
  if (!m) throw new Error('sentence needs [ ]: ' + marked)
  return { id: m[1] + m[2] + m[3], before: m[1], blank: m[2], after: m[3], ro: roMarked, wrong }
}

const SENT_LIST: Sent[] = [
  // 43
  s('[これ]は ほんです。', '[kore] wa hon desu.', ['それ', 'あれ', 'どれ']),
  s('[それ]は わたしの かばんです。', '[sore] wa watashi no kaban desu.', ['これ', 'あれ', 'どれ']),
  s('[あれ]は がっこうです。', '[are] wa gakkou desu.', ['これ', 'それ', 'どれ']),
  s('トイレは [どこ]ですか。', 'toire wa [doko] desu ka.', ['ここ', 'そこ', 'あそこ']),
  s('えきは [あそこ]です。', 'eki wa [asoko] desu.', ['ここ', 'そこ', 'どこ']),
  s('[ここ]は びょういんです。', '[koko] wa byouin desu.', ['そこ', 'あそこ', 'どこ']),
  // 44
  s('わたし[は] がくせいです。', 'watashi [wa] gakusei desu.', ['を', 'に', 'で']),
  s('わたしは ネパールじん[です]。', 'watashi wa nepaarujin [desu].', ['じゃないです', 'ですか', 'の']),
  s('たなかさん[は] せんせいです。', 'tanaka-san [wa] sensei desu.', ['を', 'に', 'と']),
  s('わたしは にほんじん[じゃないです]。', 'watashi wa nihonjin [ja nai desu].', ['です', 'ですか', 'の']),
  s('これは わたし[の] ほんです。', 'kore wa watashi [no] hon desu.', ['は', 'を', 'に']),
  s('[わたし]の なまえは アナです。', '[watashi] no namae wa ana desu.', ['あなた', 'これ', 'どこ']),
  // 45
  s('がくせいです[か]。', 'gakusei desu [ka].', ['の', 'は', 'を']),
  s('これは [なん]ですか。', 'kore wa [nan] desu ka.', ['だれ', 'いつ', 'どこ']),
  s('あの ひとは [だれ]ですか。', 'ano hito wa [dare] desu ka.', ['なん', 'いつ', 'どこ']),
  s('たんじょうびは [いつ]ですか。', 'tanjoubi wa [itsu] desu ka.', ['なん', 'だれ', 'どこ']),
  s('これは [いくら]ですか。', 'kore wa [ikura] desu ka.', ['なん', 'だれ', 'いつ']),
  s('はい、[そうです]。', 'hai, [sou desu].', ['ちがいます', 'いいえ', 'なんですか']),
  s('いいえ、[ちがいます]。', 'iie, [chigaimasu].', ['そうです', 'はい', 'どこですか']),
  // 46
  s('ごはんを [たべます]。', 'gohan o [tabemasu].', ['のみます', 'いきます', 'みます']),
  s('みずを [のみます]。', 'mizu o [nomimasu].', ['たべます', 'よみます', 'ねます']),
  s('えきに [いきます]。', 'eki ni [ikimasu].', ['きます', 'みます', 'かいます']),
  s('テレビを [みます]。', 'terebi o [mimasu].', ['よみます', 'ききます', 'かきます']),
  s('ほんを [よみます]。', 'hon o [yomimasu].', ['みます', 'かきます', 'たべます']),
  s('にほんごを [べんきょうします]。', 'nihongo o [benkyou shimasu].', ['ねます', 'おきます', 'かいます']),
  s('うちに [かえります]。', 'uchi ni [kaerimasu].', ['たべます', 'みます', 'よみます']),
  s('まいにち ろくじに [おきます]。', 'mainichi rokuji ni [okimasu].', ['ねます', 'のみます', 'かいます']),
  // 47
  s('パン[を] たべます。', 'pan [o] tabemasu.', ['に', 'で', 'と']),
  s('がっこう[に] いきます。', 'gakkou [ni] ikimasu.', ['を', 'で', 'と']),
  s('うち[で] べんきょうします。', 'uchi [de] benkyou shimasu.', ['を', 'に', 'と']),
  s('バス[で] いきます。', 'basu [de] ikimasu.', ['を', 'に', 'と']),
  s('しちじ[に] おきます。', 'shichiji [ni] okimasu.', ['を', 'で', 'と']),
  s('ともだち[と] いきます。', 'tomodachi [to] ikimasu.', ['を', 'に', 'で']),
  s('コンビニ[で] ジュースを かいます。', 'konbini [de] juusu o kaimasu.', ['を', 'に', 'と']),
  s('コーヒー[を] のみます。', 'koohii [o] nomimasu.', ['に', 'で', 'と']),
  // 48
  s('きのう テレビを [みました]。', 'kinou terebi o [mimashita].', ['みます', 'みません', 'みませんでした']),
  s('わたしは おさけを [のみません]。', 'watashi wa osake o [nomimasen].', ['のみます', 'のみました', 'のみませんでした']),
  s('あした がっこうに [いきます]。', 'ashita gakkou ni [ikimasu].', ['いきました', 'いきません', 'いきませんでした']),
  s('きのう がっこうに [いきませんでした]。', 'kinou gakkou ni [ikimasen deshita].', ['いきます', 'いきました', 'いきません']),
  s('けさ パンを [たべました]。', 'kesa pan o [tabemashita].', ['たべます', 'たべません', 'たべませんでした']),
  s('わたしは にくを [たべません]。', 'watashi wa niku o [tabemasen].', ['たべます', 'たべました', 'たべませんでした']),
]

export const SENTS: Record<string, Sent> = Object.fromEntries(SENT_LIST.map((x) => [x.id, x]))

/** Sentences of each lesson 43–48, in order. */
export const SENTS_OF: Record<number, string[]> = {
  43: SENT_LIST.slice(0, 6).map((x) => x.id),
  44: SENT_LIST.slice(6, 12).map((x) => x.id),
  45: SENT_LIST.slice(12, 19).map((x) => x.id),
  46: SENT_LIST.slice(19, 27).map((x) => x.id),
  47: SENT_LIST.slice(27, 35).map((x) => x.id),
  48: SENT_LIST.slice(35).map((x) => x.id),
}

/** What the voice reads for an item or sentence (no spaces, no 〜). */
export function itemSay(id: string): string {
  const it = ITEMS[id]
  if (it) return it.say ?? it.kana ?? id.replace(/〜/g, '')
  return id.replace(/[\s〜]/g, '')
}

export const isKanjiText = (s: string) => /[\u4e00-\u9fff]/.test(s)
