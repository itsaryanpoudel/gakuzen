// Sentence puzzles for Game World (N5). Each sentence has one missing word
// (＿＿). A round = 3 sentences of 3 different kinds; the wrong words hidden
// in chests (decoys) come only from OTHER kinds, so each word fits exactly
// one blank. Pure data + logic (no Phaser).

import { rng } from './world/generate'

export interface GameWord {
  jp: string
  kana: string
  en: string
  ne: string
}

export interface Sentence {
  kind: string
  text: string // contains ＿＿ once
  en: string
  ne: string
  answer: GameWord
}

export const BLANK = '＿＿'

// [kind, sentence, English, Nepali, answer jp, kana, English, Nepali]
type Row = [string, string, string, string, string, string, string, string]
const ROWS: Row[] = [
  ['food', 'わたしは ＿＿ を たべます。', 'I eat ___.', 'म ___ खान्छु।', 'パン', 'ぱん', 'bread', 'पाउरोटी'],
  ['food', 'あさごはんに ＿＿ を たべました。', 'I ate ___ for breakfast.', 'बिहानको खानामा ___ खाएँ।', 'たまご', 'たまご', 'egg', 'अण्डा'],
  ['food', '＿＿ は あまくて おいしいです。', '___ is sweet and tasty.', '___ गुलियो र मीठो छ।', 'りんご', 'りんご', 'apple', 'स्याउ'],
  ['food', 'にほんじんは よく ＿＿ を たべます。', 'Japanese people often eat ___.', 'जापानीहरू प्रायः ___ खान्छन्।', 'ごはん', 'ごはん', 'rice', 'भात'],
  ['food', 'うみの ちかくで ＿＿ を たべました。', 'I ate ___ near the sea.', 'समुद्र नजिक ___ खाएँ।', '魚', 'さかな', 'fish', 'माछा'],
  ['food', '＿＿ を きって サラダを つくります。', 'I cut ___ and make a salad.', '___ काटेर सलाद बनाउँछु।', 'やさい', 'やさい', 'vegetables', 'तरकारी'],
  ['drink', 'まいあさ ＿＿ を のみます。', 'I drink ___ every morning.', 'हरेक बिहान ___ पिउँछु।', 'コーヒー', 'こーひー', 'coffee', 'कफी'],
  ['drink', 'のどが かわきました。＿＿ を ください。', "I'm thirsty. ___, please.", 'तिर्खा लाग्यो। ___ दिनुहोस्।', '水', 'みず', 'water', 'पानी'],
  ['drink', 'にほんの ＿＿ は みどりいろです。', 'Japanese ___ is green.', 'जापानी ___ हरियो हुन्छ।', 'おちゃ', 'おちゃ', 'tea', 'चिया'],
  ['drink', 'うしから ＿＿ が とれます。', '___ comes from cows.', 'गाईबाट ___ आउँछ।', 'ぎゅうにゅう', 'ぎゅうにゅう', 'milk', 'दूध'],
  ['drink', 'オレンジの ＿＿ が すきです。', 'I like orange ___.', 'सुन्तलाको ___ मन पर्छ।', 'ジュース', 'じゅーす', 'juice', 'जुस'],
  ['drink', 'あたたかい ＿＿ を のみます。', 'I drink warm ___.', 'तातो ___ पिउँछु।', 'スープ', 'すーぷ', 'soup', 'सुप'],
  ['place', 'まいにち ＿＿ で べんきょうします。', 'I study at ___ every day.', 'हरेक दिन ___ मा पढ्छु।', '学校', 'がっこう', 'school', 'विद्यालय'],
  ['place', 'でんしゃに のりに ＿＿ へ いきます。', 'I go to the ___ to take a train.', 'रेल चढ्न ___ जान्छु।', '駅', 'えき', 'station', 'स्टेसन'],
  ['place', '＿＿ で ほんを かります。', 'I borrow books at the ___.', '___ मा किताब सापटी लिन्छु।', 'としょかん', 'としょかん', 'library', 'पुस्तकालय'],
  ['place', 'びょうきの とき ＿＿ へ いきます。', 'When I am sick, I go to the ___.', 'बिरामी हुँदा ___ जान्छु।', 'びょういん', 'びょういん', 'hospital', 'अस्पताल'],
  ['place', '＿＿ で やさいを かいます。', 'I buy vegetables at the ___.', '___ मा तरकारी किन्छु।', 'スーパー', 'すーぱー', 'supermarket', 'सुपरमार्केट'],
  ['place', '＿＿ に かえって ねます。', 'I go back ___ and sleep.', '___ फर्केर सुत्छु।', 'うち', 'うち', 'home', 'घर'],
  ['animal', '＿＿ が わんわん なきます。', 'The ___ barks "woof woof".', '___ भुक्छ।', '犬', 'いぬ', 'dog', 'कुकुर'],
  ['animal', '＿＿ が にゃあと なきます。', 'The ___ says "meow".', '___ म्याउँ गर्छ।', '猫', 'ねこ', 'cat', 'बिरालो'],
  ['animal', '＿＿ が そらを とんで います。', 'A ___ is flying in the sky.', '___ आकाशमा उडिरहेको छ।', '鳥', 'とり', 'bird', 'चरा'],
  ['animal', '＿＿ は はなが ながいです。', 'The ___ has a long nose.', '___ को सुँड लामो छ।', 'ぞう', 'ぞう', 'elephant', 'हात्ती'],
  ['animal', '＿＿ は にんじんが すきです。', 'The ___ likes carrots.', '___ लाई गाजर मन पर्छ।', 'うさぎ', 'うさぎ', 'rabbit', 'खरायो'],
  ['animal', '＿＿ に のって はしります。', 'I ride a ___ and run.', '___ चढेर दौडिन्छु।', 'うま', 'うま', 'horse', 'घोडा'],
  ['nature', '＿＿ が ふって います。かさを もって いきます。', "___ is falling. I'll take an umbrella.", '___ परिरहेको छ। छाता लिएर जान्छु।', '雨', 'あめ', 'rain', 'वर्षा'],
  ['nature', 'ふゆに ＿＿ が ふります。', '___ falls in winter.', 'जाडोमा ___ पर्छ।', '雪', 'ゆき', 'snow', 'हिउँ'],
  ['nature', 'よるの そらに ＿＿ が でて います。', 'The ___ is out in the night sky.', 'रातको आकाशमा ___ देखिएको छ।', '月', 'つき', 'moon', 'चन्द्रमा'],
  ['nature', '＿＿ に のぼりました。たかかったです。', 'I climbed the ___. It was high.', '___ चढें। अग्लो थियो।', '山', 'やま', 'mountain', 'पहाड'],
  ['nature', '＿＿ で およぎました。', 'I swam in the ___.', '___ मा पौडी खेलें।', '海', 'うみ', 'sea', 'समुद्र'],
  ['nature', 'さくらの ＿＿ が きれいです。', 'The cherry ___ are pretty.', 'साकुराका ___ राम्रा छन्।', '花', 'はな', 'flowers', 'फूल'],
  ['person', '＿＿ が にほんごを おしえます。', 'The ___ teaches Japanese.', '___ ले जापानी पढाउँछन्।', '先生', 'せんせい', 'teacher', 'शिक्षक'],
  ['person', '＿＿ に てがみを かきます。', 'I write a letter to my ___.', '___ लाई चिठी लेख्छु।', '友だち', 'ともだち', 'friend', 'साथी'],
  ['person', '＿＿ は びょういんで はたらきます。', 'The ___ works at a hospital.', '___ अस्पतालमा काम गर्छन्।', 'いしゃ', 'いしゃ', 'doctor', 'डाक्टर'],
  ['person', 'わたしの ＿＿ は りょうりが じょうずです。', 'My ___ is good at cooking.', 'मेरी ___ खाना पकाउन सिपालु हुनुहुन्छ।', '母', 'はは', 'mother', 'आमा'],
  ['person', '＿＿ は だいがくで べんきょうして います。', 'The ___ is studying at university.', '___ विश्वविद्यालयमा पढिरहेका छन्।', '学生', 'がくせい', 'student', 'विद्यार्थी'],
  ['person', '＿＿ は 80さいです。', 'The ___ is 80 years old.', '___ ८० वर्षकी हुनुहुन्छ।', 'おばあさん', 'おばあさん', 'grandmother', 'हजुरआमा'],
  ['thing', '＿＿ で じかんを みます。', 'I check the time on the ___.', '___ मा समय हेर्छु।', '時計', 'とけい', 'clock', 'घडी'],
  ['thing', 'としょかんで ＿＿ を よみます。', 'I read a ___ at the library.', 'पुस्तकालयमा ___ पढ्छु।', '本', 'ほん', 'book', 'किताब'],
  ['thing', '＿＿ で しゃしんを とります。', 'I take photos with a ___.', '___ ले फोटो खिच्छु।', 'カメラ', 'かめら', 'camera', 'क्यामेरा'],
  ['thing', 'あめの ひは ＿＿ を さします。', 'On rainy days I put up an ___.', 'वर्षाको दिन ___ ओढ्छु।', 'かさ', 'かさ', 'umbrella', 'छाता'],
  ['thing', '＿＿ で ともだちに でんわします。', 'I call my friend on my ___.', '___ बाट साथीलाई फोन गर्छु।', 'けいたい', 'けいたい', 'mobile phone', 'मोबाइल'],
  ['thing', '＿＿ で なまえを かきます。', 'I write my name with a ___.', '___ ले नाम लेख्छु।', 'ペン', 'ぺん', 'pen', 'कलम'],
  ['time', '＿＿ 7じに おきます。', 'I get up at 7 in the ___.', '___ ७ बजे उठ्छु।', 'あさ', 'あさ', 'morning', 'बिहान'],
  ['time', '＿＿ は にちようびでした。', '___ was Sunday.', '___ आइतबार थियो।', 'きのう', 'きのう', 'yesterday', 'हिजो'],
  ['time', '＿＿ がっこうへ いきます。', "___ I'll go to school.", '___ विद्यालय जान्छु।', 'あした', 'あした', 'tomorrow', 'भोलि'],
  ['time', '＿＿ 9じに ねます。', 'I go to bed at 9 at ___.', '___ ९ बजे सुत्छु।', 'よる', 'よる', 'night', 'राति'],
  ['time', '＿＿ は なんようびですか。', 'What day is it ___?', '___ कुन बार हो?', 'きょう', 'きょう', 'today', 'आज'],
  ['time', '＿＿ にほんへ いきました。', 'I went to Japan ___.', '___ जापान गएँ।', 'きょねん', 'きょねん', 'last year', 'गत वर्ष'],
  ['verb', 'テレビを ＿＿。', 'I ___ TV.', 'टिभी ___।', '見ます', 'みます', 'watch', 'हेर्छु'],
  ['verb', 'おんがくを ＿＿。', 'I ___ to music.', 'संगीत ___।', 'ききます', 'ききます', 'listen', 'सुन्छु'],
  ['verb', 'てがみを ＿＿。', 'I ___ a letter.', 'चिठी ___।', '書きます', 'かきます', 'write', 'लेख्छु'],
  ['verb', 'プールで ＿＿。', 'I ___ in the pool.', 'पोखरीमा ___।', 'およぎます', 'およぎます', 'swim', 'पौडी खेल्छु'],
  ['verb', 'よる 10じに ＿＿。', 'I ___ at 10 at night.', 'राति १० बजे ___।', 'ねます', 'ねます', 'sleep', 'सुत्छु'],
  ['verb', 'えきまで ＿＿。', 'I ___ to the station.', 'स्टेसनसम्म ___।', 'あるきます', 'あるきます', 'walk', 'हिँड्छु'],
  ['adj', 'この かばんは ＿＿ です。1まんえんです。', 'This bag is ___. It costs 10,000 yen.', 'यो झोला ___ छ। १० हजार येन पर्छ।', '高い', 'たかい', 'expensive', 'महँगो'],
  ['adj', 'ぞうは ＿＿ です。', 'Elephants are ___.', 'हात्ती ___ हुन्छ।', '大きい', 'おおきい', 'big', 'ठूलो'],
  ['adj', 'ありは とても ＿＿ です。', 'Ants are very ___.', 'कमिला धेरै ___ हुन्छ।', '小さい', 'ちいさい', 'small', 'सानो'],
  ['adj', 'なつは ＿＿ です。', 'Summer is ___.', 'गर्मी याम ___ हुन्छ।', 'あつい', 'あつい', 'hot', 'तातो'],
  ['adj', 'この ケーキは ＿＿ です。', 'This cake is ___.', 'यो केक ___ छ।', 'おいしい', 'おいしい', 'delicious', 'मीठो'],
  ['adj', 'この くるまは ＿＿ です。きのう かいました。', 'This car is ___. I bought it yesterday.', 'यो गाडी ___ छ। हिजो किनें।', '新しい', 'あたらしい', 'new', 'नयाँ'],
]

export const SENTENCES: Sentence[] = ROWS.map(([kind, text, en, ne, jp, kana, wen, wne]) => ({
  kind,
  text,
  en,
  ne,
  answer: { jp, kana, en: wen, ne: wne },
}))
const KINDS = [...new Set(SENTENCES.map((s) => s.kind))]
const PER_KIND = SENTENCES.length / KINDS.length

export interface Round {
  number: number // 1, 2, 3 …
  sentences: Sentence[] // 3
  decoys: GameWord[] // 6 wrong words
}

/**
 * Round n (0-based): 3 consecutive slots of a fixed shuffled sequence, so
 * every sentence is used once before any repeats and the 3 kinds differ.
 */
export function buildRound(n: number, seed = 7): Round {
  const R = rng(seed * 977 + 13)
  const kinds = [...KINDS].sort(() => R() - 0.5)
  const byKind = new Map(kinds.map((k) => [k, SENTENCES.filter((s) => s.kind === k).sort(() => R() - 0.5)]))
  const sentences: Sentence[] = []
  for (let j = 0; j < 3; j++) {
    const slot = (n * 3 + j) % SENTENCES.length
    sentences.push(byKind.get(kinds[slot % KINDS.length])![Math.floor(slot / KINDS.length) % PER_KIND])
  }
  const used = new Set(sentences.map((s) => s.kind))
  const R2 = rng(seed * 31 + n * 101)
  const decoys = SENTENCES.filter((s) => !used.has(s.kind))
    .sort(() => R2() - 0.5)
    .slice(0, 6)
    .map((s) => s.answer)
  return { number: n + 1, sentences, decoys }
}

/** The sentence split around its blank (for drawing). */
export function splitBlank(s: Sentence): [string, string] {
  const i = s.text.indexOf(BLANK)
  return [s.text.slice(0, i), s.text.slice(i + BLANK.length)]
}

export const BAG_SIZE = 5
export const HINT_AFTER_MS = 120_000

/** Stars for a finished round: fast and no mistakes = 3. */
export function starsFor(mistakes: number, ms: number): number {
  if (mistakes === 0 && ms < 4 * 60_000) return 3
  if (mistakes <= 2) return 2
  return 1
}
