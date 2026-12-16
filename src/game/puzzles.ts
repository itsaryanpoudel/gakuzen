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
// Look-alike wrong words for each answer: same shape or sound, but they do
// NOT fit the sentence. [answer jp, [jp, kana, English, Nepali] × 2]
type Look = [string, [string, string, string, string][]]
const LOOKS: Look[] = [
  ['パン', [['ペン', 'ぺん', 'pen', 'कलम'], ['バス', 'ばす', 'bus', 'बस']]],
  ['たまご', [['まご', 'まご', 'grandchild', 'नाति'], ['たばこ', 'たばこ', 'cigarette', 'चुरोट']]],
  ['りんご', [['リング', 'りんぐ', 'ring', 'औंठी'], ['りょこう', 'りょこう', 'trip', 'यात्रा']]],
  ['ごはん', [['ごぜん', 'ごぜん', 'a.m.', 'पूर्वाह्न'], ['はん', 'はん', 'half', 'आधा']]],
  ['魚', [['黒', 'くろ', 'black', 'कालो'], ['さか', 'さか', 'slope', 'ओरालो']]],
  ['やさい', [['やさしい', 'やさしい', 'kind', 'दयालु'], ['やすい', 'やすい', 'cheap', 'सस्तो']]],
  ['コーヒー', [['コピー', 'こぴー', 'copy', 'प्रतिलिपि'], ['コート', 'こーと', 'coat', 'कोट']]],
  ['水', [['木', 'き', 'tree', 'रूख'], ['火', 'ひ', 'fire', 'आगो']]],
  ['おちゃ', [['ちゃいろ', 'ちゃいろ', 'brown', 'खैरो'], ['おかね', 'おかね', 'money', 'पैसा']]],
  ['ぎゅうにゅう', [['ぎんこう', 'ぎんこう', 'bank', 'बैंक'], ['にゅういん', 'にゅういん', 'going into hospital', 'अस्पताल भर्ना']]],
  ['ジュース', [['シューズ', 'しゅーず', 'shoes', 'जुत्ता'], ['ニュース', 'にゅーす', 'news', 'समाचार']]],
  ['スープ', [['スプーン', 'すぷーん', 'spoon', 'चम्चा'], ['スポーツ', 'すぽーつ', 'sports', 'खेलकुद']]],
  ['学校', [['学生', 'がくせい', 'student', 'विद्यार्थी'], ['校長', 'こうちょう', 'principal', 'प्रधानाध्यापक']]],
  ['駅', [['馬', 'うま', 'horse', 'घोडा'], ['えいが', 'えいが', 'movie', 'चलचित्र']]],
  ['としょかん', [['としより', 'としより', 'old person', 'बूढो मान्छे'], ['たいしかん', 'たいしかん', 'embassy', 'दूतावास']]],
  ['びょういん', [['びよういん', 'びよういん', 'beauty salon', 'ब्युटी पार्लर'], ['びょうき', 'びょうき', 'illness', 'रोग']]],
  ['スーパー', [['スーツ', 'すーつ', 'suit', 'सुट'], ['スープ', 'すーぷ', 'soup', 'सुप']]],
  ['うち', [['うし', 'うし', 'cow', 'गाई'], ['いち', 'いち', 'one', 'एक']]],
  ['犬', [['大', 'だい', 'big', 'ठूलो'], ['太い', 'ふとい', 'thick', 'मोटो']]],
  ['猫', [['ねぎ', 'ねぎ', 'green onion', 'हरियो प्याज'], ['ねむい', 'ねむい', 'sleepy', 'निद्रा लागेको']]],
  ['鳥', [['島', 'しま', 'island', 'टापु'], ['とら', 'とら', 'tiger', 'बाघ']]],
  ['ぞう', [['ぞうきん', 'ぞうきん', 'cleaning cloth', 'पुछ्ने कपडा'], ['そう', 'そう', 'so', 'त्यसै']]],
  ['うさぎ', [['うそ', 'うそ', 'lie', 'झूट'], ['うしろ', 'うしろ', 'behind', 'पछाडि']]],
  ['うま', [['うみ', 'うみ', 'sea', 'समुद्र'], ['うで', 'うで', 'arm', 'पाखुरा']]],
  ['雨', [['南', 'みなみ', 'south', 'दक्षिण'], ['西', 'にし', 'west', 'पश्चिम']]],
  ['雪', [['電気', 'でんき', 'electricity', 'बिजुली'], ['雲', 'くも', 'cloud', 'बादल']]],
  ['月', [['目', 'め', 'eye', 'आँखा'], ['用', 'よう', 'errand', 'काम']]],
  ['山', [['出口', 'でぐち', 'exit', 'निकास'], ['川', 'かわ', 'river', 'नदी']]],
  ['海', [['毎日', 'まいにち', 'every day', 'हरेक दिन'], ['梅', 'うめ', 'plum', 'आरु']]],
  ['花', [['鼻', 'はな', 'nose', 'नाक'], ['草', 'くさ', 'grass', 'घाँस']]],
  ['先生', [['先月', 'せんげつ', 'last month', 'गत महिना'], ['先週', 'せんしゅう', 'last week', 'गत हप्ता']]],
  ['友だち', [['左', 'ひだり', 'left', 'बायाँ'], ['右', 'みぎ', 'right', 'दायाँ']]],
  ['いしゃ', [['いす', 'いす', 'chair', 'कुर्सी'], ['かいしゃ', 'かいしゃ', 'company', 'कम्पनी']]],
  ['母', [['はし', 'はし', 'chopsticks', 'चपस्टिक'], ['はこ', 'はこ', 'box', 'बाकस']]],
  ['学生', [['学校', 'がっこう', 'school', 'विद्यालय'], ['大学', 'だいがく', 'university', 'विश्वविद्यालय']]],
  ['おばあさん', [['おべんとう', 'おべんとう', 'lunch box', 'खाजा बाकस'], ['おかね', 'おかね', 'money', 'पैसा']]],
  ['時計', [['時間', 'じかん', 'time', 'समय'], ['時々', 'ときどき', 'sometimes', 'कहिलेकाहीं']]],
  ['本', [['木', 'き', 'tree', 'रूख'], ['体', 'からだ', 'body', 'शरीर']]],
  ['カメラ', [['カレー', 'かれー', 'curry', 'करी'], ['カメ', 'かめ', 'turtle', 'कछुवा']]],
  ['かさ', [['かぎ', 'かぎ', 'key', 'साँचो'], ['かお', 'かお', 'face', 'अनुहार']]],
  ['けいたい', [['けいさつ', 'けいさつ', 'police', 'प्रहरी'], ['けっこん', 'けっこん', 'marriage', 'विवाह']]],
  ['ペン', [['パン', 'ぱん', 'bread', 'पाउरोटी'], ['ベンチ', 'べんち', 'bench', 'बेन्च']]],
  ['あさ', [['あし', 'あし', 'leg', 'खुट्टा'], ['あお', 'あお', 'blue', 'निलो']]],
  ['きのう', [['きのこ', 'きのこ', 'mushroom', 'च्याउ'], ['きもの', 'きもの', 'kimono', 'किमोनो']]],
  ['あした', [['あたま', 'あたま', 'head', 'टाउको'], ['あいだ', 'あいだ', 'between', 'बीच']]],
  ['よる', [['よむ', 'よむ', 'to read', 'पढ्नु'], ['よこ', 'よこ', 'side', 'छेउ']]],
  ['きょう', [['きょうしつ', 'きょうしつ', 'classroom', 'कक्षाकोठा'], ['きょうだい', 'きょうだい', 'brothers and sisters', 'दाजुभाइ दिदीबहिनी']]],
  ['きょねん', [['きねん', 'きねん', 'memorial', 'स्मरण'], ['きょうみ', 'きょうみ', 'interest', 'रुचि']]],
  ['見ます', [['貝', 'かい', 'shellfish', 'शंख'], ['目', 'め', 'eye', 'आँखा']]],
  ['ききます', [['きります', 'きります', 'cut', 'काट्छु'], ['いきます', 'いきます', 'go', 'जान्छु']]],
  ['書きます', [['昼', 'ひる', 'noon', 'दिउँसो'], ['春', 'はる', 'spring', 'वसन्त']]],
  ['およぎます', [['おきます', 'おきます', 'get up', 'उठ्छु'], ['おります', 'おります', 'get off', 'ओर्लन्छु']]],
  ['ねます', [['ねこ', 'ねこ', 'cat', 'बिरालो'], ['ねつ', 'ねつ', 'fever', 'ज्वरो']]],
  ['あるきます', [['あります', 'あります', 'there is', 'छ'], ['あらいます', 'あらいます', 'wash', 'धुन्छु']]],
  ['高い', [['高校', 'こうこう', 'high school', 'माध्यमिक विद्यालय'], ['東京', 'とうきょう', 'Tokyo', 'टोकियो']]],
  ['大きい', [['犬', 'いぬ', 'dog', 'कुकुर'], ['天気', 'てんき', 'weather', 'मौसम']]],
  ['小さい', [['少し', 'すこし', 'a little', 'अलिकति'], ['水', 'みず', 'water', 'पानी']]],
  ['あつい', [['いつ', 'いつ', 'when', 'कहिले'], ['あと', 'あと', 'after', 'पछि']]],
  ['おいしい', [['おおい', 'おおい', 'many', 'धेरै'], ['おとうと', 'おとうと', 'younger brother', 'भाइ']]],
  ['新しい', [['親', 'おや', 'parent', 'अभिभावक'], ['新聞', 'しんぶん', 'newspaper', 'अखबार']]],
]
const LOOK = new Map(LOOKS.map(([a, ws]) => [a, ws.map(([jp, kana, en, ne]) => ({ jp, kana, en, ne }))]))
export const lookalikes = (jp: string): GameWord[] => LOOK.get(jp) ?? []

/** Words with kanji (for the reading question on locked chests). */
const KANJI = /[一-鿿]/
export const KANJI_WORDS: GameWord[] = [
  ...new Map(
    [...SENTENCES.map((s) => s.answer), ...[...LOOK.values()].flat()].filter((w) => KANJI.test(w.jp) && w.jp !== w.kana).map((w) => [w.jp, w]),
  ).values(),
]

export interface LockQuestion {
  word: GameWord
  choices: string[] // 3 readings (kana)
  correct: number
}

/** A quick reading question: "how do you read 山?" with 3 choices. */
export function lockQuestion(R: () => number, avoid: string): LockQuestion {
  const pool = KANJI_WORDS.filter((w) => w.jp !== avoid)
  const word = pool[Math.floor(R() * pool.length)]
  const others = [...new Set(KANJI_WORDS.map((w) => w.kana).filter((k) => k !== word.kana))].sort(() => R() - 0.5).slice(0, 2)
  const choices = [word.kana, ...others].sort(() => R() - 0.5)
  return { word, choices, correct: choices.indexOf(word.kana) }
}

/** 👹 The boss's baby-oni question: how to read a kanji word from this
 *  round (its answers and decoys), so the boss tests what the player just
 *  saw. Words in `avoid` (already asked) are skipped while others are left;
 *  a round without kanji words uses the general list. */
export function bossQuestion(round: Round, R: () => number, avoid: string[] = []): LockQuestion {
  const own = [...new Map([...round.sentences.map((s) => s.answer), ...round.decoys].filter((w) => KANJI.test(w.jp) && w.jp !== w.kana).map((w) => [w.jp, w])).values()]
  const fresh = own.filter((w) => !avoid.includes(w.jp))
  const pool = fresh.length ? fresh : KANJI_WORDS.filter((w) => !avoid.includes(w.jp))
  const list = pool.length ? pool : KANJI_WORDS
  const word = list[Math.floor(R() * list.length)]
  const kanas = [...new Set([...own, ...KANJI_WORDS].map((w) => w.kana).filter((k) => k !== word.kana))]
  // look-alike readings first (same first sound), so it is not too easy
  const near = kanas.filter((k) => k[0] === word.kana[0]).sort(() => R() - 0.5)
  const rest = kanas.filter((k) => k[0] !== word.kana[0]).sort(() => R() - 0.5)
  const others = [...near.slice(0, 1), ...rest].slice(0, 2)
  const choices = [word.kana, ...others].sort(() => R() - 0.5)
  return { word, choices, correct: choices.indexOf(word.kana) }
}

const KINDS = [...new Set(SENTENCES.map((s) => s.kind))]
const PER_KIND = SENTENCES.length / KINDS.length

export interface Round {
  number: number // 1, 2, 3 …
  sentences: Sentence[] // 3
  decoys: GameWord[] // 12 wrong words: 6 look-alikes + 6 from other kinds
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
  const answers = new Set(sentences.map((s) => s.answer.jp))
  const seen = new Set<string>()
  const ok = (w: GameWord) => !answers.has(w.jp) && !seen.has(w.jp) && seen.add(w.jp)
  // 2 look-alikes per answer (they look or sound like it but don't fit)
  const looks = sentences.flatMap((s) => lookalikes(s.answer.jp)).filter(ok)
  const others = SENTENCES.filter((s) => !used.has(s.kind))
    .sort(() => R2() - 0.5)
    .map((s) => s.answer)
    .filter(ok)
    .slice(0, 12 - looks.length)
  const decoys = [...looks, ...others].sort(() => R2() - 0.5)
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
