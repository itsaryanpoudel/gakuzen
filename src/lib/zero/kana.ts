// Japanese Zero Course: every kana taught in lessons 1–21.
// ch = the character, ro = romaji (Hepburn), pic = the memory picture,
// word/wordRo/wordPic = an example word that uses the character.
// The memory stories and word meanings (en/ja/ne) are in text-<lang>.ts.

export interface Kana {
  ch: string
  ro: string
  pic: string
  word: string
  wordRo: string
  wordPic: string
}

const k = (ch: string, ro: string, pic: string, word: string, wordRo: string, wordPic: string): Kana => ({
  ch, ro, pic, word, wordRo, wordPic,
})

export const KANA: Kana[] = [
  // ---- hiragana ----
  k('あ', 'a', '🍎', 'あめ', 'ame', '☔'),
  k('い', 'i', '🐟', 'いぬ', 'inu', '🐕'),
  k('う', 'u', '😣', 'うみ', 'umi', '🌊'),
  k('え', 'e', '🦩', 'えき', 'eki', '🚉'),
  k('お', 'o', '⛳', 'おに', 'oni', '👹'),
  k('か', 'ka', '🦟', 'かさ', 'kasa', '☂️'),
  k('き', 'ki', '🔑', 'きつね', 'kitsune', '🦊'),
  k('く', 'ku', '🐤', 'くま', 'kuma', '🐻'),
  k('け', 'ke', '🫖', 'けむり', 'kemuri', '💨'),
  k('こ', 'ko', '🎏', 'こども', 'kodomo', '🧒'),
  k('さ', 'sa', '💃', 'さかな', 'sakana', '🐟'),
  k('し', 'shi', '🎣', 'しか', 'shika', '🦌'),
  k('す', 'su', '🪢', 'すし', 'sushi', '🍣'),
  k('せ', 'se', '🪑', 'せんせい', 'sensei', '🧑‍🏫'),
  k('そ', 'so', '🧵', 'そら', 'sora', '🌤️'),
  k('た', 'ta', '✏️', 'たこ', 'tako', '🐙'),
  k('ち', 'chi', '📣', 'ちず', 'chizu', '🗺️'),
  k('つ', 'tsu', '🌊', 'つき', 'tsuki', '🌙'),
  k('て', 'te', '✋', 'てがみ', 'tegami', '✉️'),
  k('と', 'to', '🦶', 'とり', 'tori', '🐦'),
  k('な', 'na', '🧘', 'なつ', 'natsu', '☀️'),
  k('に', 'ni', '🦵', 'にく', 'niku', '🍖'),
  k('ぬ', 'nu', '🍜', 'ぬいぐるみ', 'nuigurumi', '🧸'),
  k('ね', 'ne', '🐈', 'ねこ', 'neko', '🐈'),
  k('の', 'no', '🚫', 'のり', 'nori', '🍙'),
  k('は', 'ha', '😆', 'はな', 'hana', '🌸'),
  k('ひ', 'hi', '😁', 'ひこうき', 'hikouki', '✈️'),
  k('ふ', 'fu', '🗻', 'ふね', 'fune', '🚢'),
  k('へ', 'he', '⛰️', 'へび', 'hebi', '🐍'),
  k('ほ', 'ho', '🏠', 'ほし', 'hoshi', '⭐'),
  k('ま', 'ma', '🛍️', 'まど', 'mado', '🪟'),
  k('み', 'mi', '🎵', 'みみ', 'mimi', '👂'),
  k('む', 'mu', '🐄', 'むし', 'mushi', '🐛'),
  k('め', 'me', '👁️', 'めがね', 'megane', '👓'),
  k('も', 'mo', '🪝', 'もも', 'momo', '🍑'),
  k('や', 'ya', '🐂', 'やま', 'yama', '⛰️'),
  k('ゆ', 'yu', '♨️', 'ゆき', 'yuki', '❄️'),
  k('よ', 'yo', '🪀', 'よる', 'yoru', '🌃'),
  k('ら', 'ra', '🐇', 'らいおん', 'raion', '🦁'),
  k('り', 'ri', '🌾', 'りんご', 'ringo', '🍎'),
  k('る', 'ru', '🎢', 'くるま', 'kuruma', '🚗'),
  k('れ', 're', '🏃', 'れもん', 'remon', '🍋'),
  k('ろ', 'ro', '🛣️', 'ろうそく', 'rousoku', '🕯️'),
  k('わ', 'wa', '😭', 'わに', 'wani', '🐊'),
  k('を', 'o (wo)', '🤸', 'ほんをよむ', 'hon o yomu', '📖'),
  k('ん', 'n', '🔤', 'ほん', 'hon', '📚'),
  // dakuten / handakuten
  k('が', 'ga', '', 'がっこう', 'gakkou', '🏫'),
  k('ぎ', 'gi', '', 'かぎ', 'kagi', '🔑'),
  k('ぐ', 'gu', '', 'ぐんて', 'gunte', '🧤'),
  k('げ', 'ge', '', 'げた', 'geta', '👡'),
  k('ご', 'go', '', 'りんご', 'ringo', '🍎'),
  k('ざ', 'za', '', 'ざる', 'zaru', '🧺'),
  k('じ', 'ji', '', 'じしょ', 'jisho', '📕'),
  k('ず', 'zu', '', 'みず', 'mizu', '💧'),
  k('ぜ', 'ze', '', 'かぜ', 'kaze', '🌬️'),
  k('ぞ', 'zo', '', 'ぞう', 'zou', '🐘'),
  k('だ', 'da', '', 'だんご', 'dango', '🍡'),
  k('ぢ', 'ji', '', 'はなぢ', 'hanaji', '🤧'),
  k('づ', 'zu', '', 'つづく', 'tsuzuku', '➡️'),
  k('で', 'de', '', 'でんわ', 'denwa', '☎️'),
  k('ど', 'do', '', 'まど', 'mado', '🪟'),
  k('ば', 'ba', '', 'ばら', 'bara', '🌹'),
  k('び', 'bi', '', 'へび', 'hebi', '🐍'),
  k('ぶ', 'bu', '', 'ぶた', 'buta', '🐖'),
  k('べ', 'be', '', 'かべ', 'kabe', '🧱'),
  k('ぼ', 'bo', '', 'ぼうし', 'boushi', '🧢'),
  k('ぱ', 'pa', '', 'かんぱい', 'kanpai', '🥂'),
  k('ぴ', 'pi', '', 'ぴかぴか', 'pikapika', '✨'),
  k('ぷ', 'pu', '', 'てんぷら', 'tenpura', '🍤'),
  k('ぺ', 'pe', '', 'ぺこぺこ', 'pekopeko', '😋'),
  k('ぽ', 'po', '', 'さんぽ', 'sanpo', '🚶'),
  // small ゃゅょ
  k('きゃ', 'kya', '', 'きゃく', 'kyaku', '🧳'),
  k('きゅ', 'kyu', '', 'きゅうり', 'kyuuri', '🥒'),
  k('きょ', 'kyo', '', 'きょう', 'kyou', '📅'),
  k('しゃ', 'sha', '', 'しゃしん', 'shashin', '📷'),
  k('しゅ', 'shu', '', 'しゅくだい', 'shukudai', '📝'),
  k('しょ', 'sho', '', 'じしょ', 'jisho', '📕'),
  k('ちゃ', 'cha', '', 'おちゃ', 'ocha', '🍵'),
  k('ちゅ', 'chu', '', 'ちゅうい', 'chuui', '⚠️'),
  k('ちょ', 'cho', '', 'ちょうちょ', 'chouchou', '🦋'),
  k('にゃ', 'nya', '', 'にゃあ', 'nyaa', '🐈'),
  k('にゅ', 'nyu', '', 'にゅうがく', 'nyuugaku', '🎒'),
  k('にょ', 'nyo', '', 'にょろにょろ', 'nyoronyoro', '🐍'),
  k('ひゃ', 'hya', '', 'ひゃく', 'hyaku', '💯'),
  k('ひゅ', 'hyu', '', 'ひゅう', 'hyuu', '🌬️'),
  k('ひょ', 'hyo', '', 'ひょう', 'hyou', '🐆'),
  k('みゃ', 'mya', '', 'みゃく', 'myaku', '💓'),
  k('みゅ', 'myu', '', 'みゅうじかる', 'myuujikaru', '🎭'),
  k('みょ', 'myo', '', 'みょうじ', 'myouji', '🪪'),
  k('りゃ', 'rya', '', 'りゃく', 'ryaku', '✂️'),
  k('りゅ', 'ryu', '', 'りゅう', 'ryuu', '🐉'),
  k('りょ', 'ryo', '', 'りょこう', 'ryokou', '🧳'),
  k('ぎゃ', 'gya', '', 'ぎゃく', 'gyaku', '🔄'),
  k('ぎゅ', 'gyu', '', 'ぎゅうにゅう', 'gyuunyuu', '🥛'),
  k('ぎょ', 'gyo', '', 'きんぎょ', 'kingyo', '🐠'),
  k('じゃ', 'ja', '', 'じゃんけん', 'janken', '✊'),
  k('じゅ', 'ju', '', 'じゅう', 'juu', '🔟'),
  k('じょ', 'jo', '', 'じょうず', 'jouzu', '👍'),
  k('びゃ', 'bya', '', 'さんびゃく', 'sanbyaku', '💯'),
  k('びゅ', 'byu', '', 'びゅん', 'byun', '💨'),
  k('びょ', 'byo', '', 'びょういん', 'byouin', '🏥'),
  k('ぴゃ', 'pya', '', 'ろっぴゃく', 'roppyaku', '💯'),
  k('ぴゅ', 'pyu', '', 'ぴゅう', 'pyuu', '🌬️'),
  k('ぴょ', 'pyo', '', 'ぴょん', 'pyon', '🐸'),
  // ---- katakana ----
  k('ア', 'a', '🪓', 'アイス', 'aisu', '🍦'),
  k('イ', 'i', '🪶', 'イルカ', 'iruka', '🐬'),
  k('ウ', 'u', '🎩', 'ウインク', 'uinku', '😉'),
  k('エ', 'e', '🛗', 'エプロン', 'epuron', '🧑‍🍳'),
  k('オ', 'o', '🎤', 'オレンジ', 'orenji', '🍊'),
  k('カ', 'ka', '🦟', 'カメラ', 'kamera', '📷'),
  k('キ', 'ki', '🔑', 'キウイ', 'kiui', '🥝'),
  k('ク', 'ku', '🐤', 'クッキー', 'kukkii', '🍪'),
  k('ケ', 'ke', '🫖', 'ケーキ', 'keeki', '🍰'),
  k('コ', 'ko', '📦', 'コアラ', 'koara', '🐨'),
  k('サ', 'sa', '🐎', 'サラダ', 'sarada', '🥗'),
  k('シ', 'shi', '😊', 'シャツ', 'shatsu', '👕'),
  k('ス', 'su', '⛷️', 'スープ', 'suupu', '🍲'),
  k('セ', 'se', '🪑', 'セーター', 'seetaa', '🧥'),
  k('ソ', 'so', '🪡', 'ソファ', 'sofa', '🛋️'),
  k('タ', 'ta', '🪁', 'タクシー', 'takushii', '🚕'),
  k('チ', 'chi', '📣', 'チーズ', 'chiizu', '🧀'),
  k('ツ', 'tsu', '🌊', 'ツリー', 'tsurii', '🎄'),
  k('テ', 'te', '📺', 'テレビ', 'terebi', '📺'),
  k('ト', 'to', '🗿', 'トマト', 'tomato', '🍅'),
  k('ナ', 'na', '🔪', 'ナイフ', 'naifu', '🔪'),
  k('ニ', 'ni', '🦵', 'ニュース', 'nyuusu', '📰'),
  k('ヌ', 'nu', '🥢', 'ヌードル', 'nuudoru', '🍜'),
  k('ネ', 'ne', '👔', 'ネクタイ', 'nekutai', '👔'),
  k('ノ', 'no', '🖌️', 'ノート', 'nooto', '📓'),
  k('ハ', 'ha', '😮', 'ハンバーガー', 'hanbaagaa', '🍔'),
  k('ヒ', 'hi', '👠', 'ヒーロー', 'hiiroo', '🦸'),
  k('フ', 'fu', '🌬️', 'フルーツ', 'furuutsu', '🍇'),
  k('ヘ', 'he', '⛰️', 'ヘリコプター', 'herikoputaa', '🚁'),
  k('ホ', 'ho', '🌲', 'ホテル', 'hoteru', '🏨'),
  k('マ', 'ma', '😷', 'マスク', 'masuku', '😷'),
  k('ミ', 'mi', '🐱', 'ミルク', 'miruku', '🥛'),
  k('ム', 'mu', '🐄', 'ゲーム', 'geemu', '🎮'),
  k('メ', 'me', '❌', 'メロン', 'meron', '🍈'),
  k('モ', 'mo', '🪝', 'メモ', 'memo', '📝'),
  k('ヤ', 'ya', '🐂', 'タイヤ', 'taiya', '🛞'),
  k('ユ', 'yu', '↩️', 'ユニフォーム', 'yunifoomu', '🎽'),
  k('ヨ', 'yo', '🪀', 'ヨット', 'yotto', '⛵'),
  k('ラ', 'ra', '🐇', 'ラーメン', 'raamen', '🍜'),
  k('リ', 'ri', '🌾', 'リボン', 'ribon', '🎀'),
  k('ル', 'ru', '🌱', 'ボール', 'booru', '⚽'),
  k('レ', 're', '🦵', 'レモン', 'remon', '🍋'),
  k('ロ', 'ro', '🤖', 'ロボット', 'robotto', '🤖'),
  k('ワ', 'wa', '😭', 'ワッフル', 'waffuru', '🧇'),
  k('ヲ', 'o (wo)', '🤸', '', '', ''),
  k('ン', 'n', '😉', 'ペン', 'pen', '🖊️'),
  k('ガ', 'ga', '', 'ガム', 'gamu', '🍬'),
  k('ギ', 'gi', '', 'ギター', 'gitaa', '🎸'),
  k('グ', 'gu', '', 'グラス', 'gurasu', '🥛'),
  k('ゲ', 'ge', '', 'ゲーム', 'geemu', '🎮'),
  k('ゴ', 'go', '', 'ゴール', 'gooru', '🥅'),
  k('ザ', 'za', '', 'ピザ', 'piza', '🍕'),
  k('ジ', 'ji', '', 'ジュース', 'juusu', '🧃'),
  k('ズ', 'zu', '', 'チーズ', 'chiizu', '🧀'),
  k('ゼ', 'ze', '', 'ゼリー', 'zerii', '🍮'),
  k('ゾ', 'zo', '', 'ゾーン', 'zoon', '🎯'),
  k('ダ', 'da', '', 'ダンス', 'dansu', '💃'),
  k('デ', 'de', '', 'デパート', 'depaato', '🏬'),
  k('ド', 'do', '', 'ドア', 'doa', '🚪'),
  k('バ', 'ba', '', 'バス', 'basu', '🚌'),
  k('ビ', 'bi', '', 'ビル', 'biru', '🏢'),
  k('ブ', 'bu', '', 'ブーツ', 'buutsu', '🥾'),
  k('ベ', 'be', '', 'ベッド', 'beddo', '🛏️'),
  k('ボ', 'bo', '', 'ボタン', 'botan', '🔘'),
  k('パ', 'pa', '', 'パン', 'pan', '🍞'),
  k('ピ', 'pi', '', 'ピアノ', 'piano', '🎹'),
  k('プ', 'pu', '', 'プール', 'puuru', '🏊'),
  k('ペ', 'pe', '', 'ペンギン', 'pengin', '🐧'),
  k('ポ', 'po', '', 'ポスト', 'posuto', '📮'),
  k('ー', '(long)', '', 'コーヒー', 'koohii', '☕'),
  // small ャュョ and foreign sounds
  k('キャ', 'kya', '', 'キャンプ', 'kyanpu', '🏕️'),
  k('シャ', 'sha', '', 'シャワー', 'shawaa', '🚿'),
  k('チャ', 'cha', '', 'チャンス', 'chansu', '🍀'),
  k('ジャ', 'ja', '', 'ジャム', 'jamu', '🍓'),
  k('ニュ', 'nyu', '', 'メニュー', 'menyuu', '📋'),
  k('ジュ', 'ju', '', 'ジュース', 'juusu', '🧃'),
  k('チョ', 'cho', '', 'チョコ', 'choko', '🍫'),
  k('ショ', 'sho', '', 'ショップ', 'shoppu', '🛍️'),
  k('ティ', 'ti', '', 'パーティー', 'paatii', '🎉'),
  k('ディ', 'di', '', 'ディナー', 'dinaa', '🍽️'),
  k('ファ', 'fa', '', 'ファン', 'fan', '🙌'),
  k('フィ', 'fi', '', 'フィルム', 'firumu', '🎞️'),
  k('フェ', 'fe', '', 'カフェ', 'kafe', '☕'),
  k('フォ', 'fo', '', 'フォーク', 'fooku', '🍴'),
  k('ウィ', 'wi', '', 'ウィンドウ', 'windou', '🪟'),
  k('ウェ', 'we', '', 'ウェブ', 'webu', '🌐'),
  k('チェ', 'che', '', 'チェス', 'chesu', '♟️'),
  k('シェ', 'she', '', 'シェフ', 'shefu', '🧑‍🍳'),
  k('ジェ', 'je', '', 'ジェット', 'jetto', '✈️'),
]

export const KANA_BY_CH: Record<string, Kana> = Object.fromEntries(KANA.map((x) => [x.ch, x]))

const split = (s: string) => s.split(' ')

export const HIRA_BASIC = split('あ い う え お か き く け こ さ し す せ そ た ち つ て と な に ぬ ね の は ひ ふ へ ほ ま み む め も や ゆ よ ら り る れ ろ わ を ん')
export const HIRA_DAKU = split('が ぎ ぐ げ ご ざ じ ず ぜ ぞ だ ぢ づ で ど ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ')
export const HIRA_YOON = split('きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ にゃ にゅ にょ ひゃ ひゅ ひょ みゃ みゅ みょ りゃ りゅ りょ ぎゃ ぎゅ ぎょ じゃ じゅ じょ びゃ びゅ びょ ぴゃ ぴゅ ぴょ')
export const KATA_BASIC = split('ア イ ウ エ オ カ キ ク ケ コ サ シ ス セ ソ タ チ ツ テ ト ナ ニ ヌ ネ ノ ハ ヒ フ ヘ ホ マ ミ ム メ モ ヤ ユ ヨ ラ リ ル レ ロ ワ ヲ ン')
export const KATA_DAKU = split('ガ ギ グ ゲ ゴ ザ ジ ズ ゼ ゾ ダ デ ド バ ビ ブ ベ ボ パ ピ プ ペ ポ')
export const KATA_YOON = split('キャ シャ チャ ジャ ニュ ジュ チョ ショ ティ ディ ファ フィ フェ フォ ウィ ウェ チェ シェ ジェ')

/** Katakana → the hiragana with the same sound (for "you already know か" hints). */
export function hiraOf(kata: string): string {
  return [...kata].map((c) => {
    const code = c.charCodeAt(0)
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : c
  }).join('')
}

/** What the browser voice should read for a character ("ー" alone is silent). */
export function speakText(ch: string): string {
  if (ch === 'ー') return 'コーヒー'
  if (ch === 'を' || ch === 'ヲ') return 'を'
  return ch
}
