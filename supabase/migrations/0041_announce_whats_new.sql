-- =====================================================================
-- 0041: Ready-made "What's new" announcement drafts (owner, Dec 2026)
-- =====================================================================
-- From now on every new feature comes with announcement DRAFTS (owner chose
-- "A: draft, I publish"). Nothing here reaches students until an admin
-- presses Publish:
--   * Admin -> Events & Announcements: 5 draft announcements, one for each
--     new thing of the last 3 days (aquarium decorations, selling fish, daily
--     goals, the new Home, special event creatures). Each has a picture (it
--     ships with the site: public/announce) and, for students, a big
--     "Show me how" button that starts a guided-arrow tour of that feature
--     (the tours are in the app: src/lib/tours.ts).
--   * Admin -> Popup Announcements: one draft "What's new" popup with a
--     button to the Events page.
-- Texts are in English, Japanese and Nepali in one message (the admin can
-- edit them before publishing).
--
-- Needs 0006, 0012. Safe to run more than once (fixed ids; an existing draft
-- or an already published one is left as it is). No other data is changed.

-- --------------------------------------------------------------------
-- 1. Aquarium decorations (0040)
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0041-0000-4000-8000-000000000001',
  '🎨 New! Decorate your aquarium · 水そうをかざろう · आफ्नो एक्वेरियम सजाउनुहोस्',
  $t$Your aquarium has a new realistic look, and now you can decorate it!

🎨 Tap "Decorate" in My Aquarium and buy items with your credits: a red torii gate, a glowing stone lantern, a castle, cherry blossoms, a kanji stone that shows your heaviest fish, Mount Fuji and festival backgrounds, and more.
🤿 Get the diver: tap him to feed all your hungry fish at once.
🫧 Helpful items: air bubbler, auto-feeder, water filter, thermometer, feeding ring and a snail helper make looking after your fish easier.

Study, earn credits, and make your tank the best one! Your friends can see it on your profile. Tap "Show me how" for a quick tour.

――――――――――
水そうがリアルになりました。かざりつけもできます!

🎨 「マイ水そう」の「かざる」から、クレジットでアイテムを買えます。赤い鳥居、光る石灯籠、お城、桜、いちばん重い魚の漢字が入った漢字石、富士山やお祭りの背景など。
🤿 ダイバー:タップすると、おなかをすかせた魚みんなにエサをあげます。
🫧 役に立つアイテム:エアーポンプ、自動エサやり機、ろか器、水温計、エサやりリング、おそうじ貝。

勉強してクレジットをためて、自分だけの水そうを作ろう!友だちもプロフィールで見られます。

――――――――――
तपाईंको एक्वेरियम अब वास्तविक जस्तो देखिन्छ, र तपाईं यसलाई सजाउन सक्नुहुन्छ!

🎨 "मेरो एक्वेरियम" मा "सजाउनुहोस्" थिचेर क्रेडिटले सामान किन्नुहोस्: रातो तोरी गेट, बत्ती बल्ने ढुङ्गाको लालटिन, दरबार, चेरी फूल, तपाईंको सबैभन्दा गह्रौं माछाको कान्जी भएको ढुङ्गा, फुजी हिमाल र चाडको पृष्ठभूमि, र अरू धेरै।
🤿 डुबुल्की मार्ने: थिच्दा सबै भोका माछालाई एकैपटक खाना दिन्छ।
🫧 उपयोगी सामान: हावाको बुलबुले, स्वचालित खाना दिने, पानी फिल्टर, थर्मोमिटर, खाना दिने रिङ र सहयोगी शंखेकीरा।

पढ्नुहोस्, क्रेडिट कमाउनुहोस् र आफ्नो ट्याङ्क सबैभन्दा राम्रो बनाउनुहोस्! साथीहरूले तपाईंको प्रोफाइलमा हेर्न सक्छन्।$t$,
  'announcement',
  'site/aquarium-decor.jpg',
  'everyone',
  'draft',
  'admin'
)
on conflict (id) do nothing;

-- --------------------------------------------------------------------
-- 2. Selling fish (0038)
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0041-0000-4000-8000-000000000003',
  '💰 New! Sell your fish for credits · 魚を売ろう · माछा बेचेर क्रेडिट कमाउनुहोस्',
  $t$Too many fish in your tank? Now you can sell them!

💰 Every fish in My Aquarium has a "Sell" button. Bigger, heavier fish give more credits, and golden fish are worth even more.
📅 You can sell a few fish each day.

Tap "Show me how" to see where the button is.

――――――――――
水そうの魚を売れるようになりました!

💰 「マイ水そう」の魚それぞれに「売る」ボタンがあります。大きくて重い魚ほどクレジットが多く、金色の魚はもっと高く売れます。
📅 1日に売れる数には上限があります。

「使い方を見る」でボタンの場所を確認しよう。

――――――――――
ट्याङ्कमा धेरै माछा भए? अब तपाईं तिनलाई बेच्न सक्नुहुन्छ!

💰 "मेरो एक्वेरियम" का हरेक माछामा "बेच्नुहोस्" बटन छ। ठूला र गह्रौं माछाले बढी क्रेडिट दिन्छन्, सुनौला माछा झन् महँगा।
📅 दिनमा केही माछा मात्र बेच्न सकिन्छ।

बटन कहाँ छ हेर्न "कसरी गर्ने हेर्नुहोस्" थिच्नुहोस्।$t$,
  'announcement', 'site/sell-fish.jpg', 'everyone', 'draft', 'admin'
)
on conflict (id) do nothing;

-- --------------------------------------------------------------------
-- 3. Daily goals (0039)
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0041-0000-4000-8000-000000000004',
  '📋 New! Daily goals with a reward · 今日の目標 · दैनिक लक्ष्य',
  $t$Every day you get a few small study goals, like "Answer 10 quiz questions" or "Study 10 flashcards".

📋 Tap the 📋 button: the red number shows how many goals are left today.
🎁 Finish every goal and tap Claim to get bonus credits.
🐠 It also tells you when a fish in your aquarium is hungry.

――――――――――
毎日、小さな学習目標がとどきます。「クイズに10問答える」「単語カードを10まい勉強する」など。

📋 📋ボタンをタップ。赤い数字は今日のこりの目標の数です。
🎁 全部できたら「受け取る」でボーナスクレジット!
🐠 水そうの魚がおなかをすかせている時も教えてくれます。

――――――――――
हरेक दिन तपाईंले साना पढाइ लक्ष्य पाउनुहुन्छ, जस्तै "१० क्विज प्रश्नको उत्तर दिनुहोस्" वा "१० फ्ल्यासकार्ड पढ्नुहोस्"।

📋 📋 बटन थिच्नुहोस्: रातो अङ्कले आज बाँकी लक्ष्य देखाउँछ।
🎁 सबै पूरा गरेर बोनस क्रेडिट लिनुहोस्।
🐠 एक्वेरियमको माछा भोकाएको बेला पनि बताउँछ।$t$,
  'announcement', 'site/daily-goals.jpg', 'everyone', 'draft', 'admin'
)
on conflict (id) do nothing;

-- --------------------------------------------------------------------
-- 4. The new Home page (design A)
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0041-0000-4000-8000-000000000005',
  '🏠 A brand-new Home page · 新しいホーム · नयाँ होम पेज',
  $t$Your Home page has a fresh new look!

🏅 Your level, badges and credits at a glance.
▶️ One big button to start a quiz.
🃏 Flashcards, 🎣 Kanji Fishing, 🐠 My Aquarium and 📒 Study Notebook, each one tap away.

――――――――――
ホームが新しくなりました!

🏅 レベル、バッジ、クレジットがひと目でわかります。
▶️ 大きなボタンですぐクイズを始められます。
🃏 単語カード、🎣 漢字フィッシング、🐠 マイ水そう、📒 学習ノートにもワンタップ。

――――――――――
तपाईंको होम पेज नयाँ रूपमा!

🏅 लेभल, ब्याज र क्रेडिट एकै नजरमा।
▶️ क्विज सुरु गर्न एउटा ठूलो बटन।
🃏 फ्ल्यासकार्ड, 🎣 कान्जी फिसिङ, 🐠 मेरो एक्वेरियम र 📒 नोटबुक, एकै थिचाइमा।$t$,
  'announcement', 'site/new-home.jpg', 'everyone', 'draft', 'admin'
)
on conflict (id) do nothing;

-- --------------------------------------------------------------------
-- 5. Special event creatures (0034, 0035)
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0041-0000-4000-8000-000000000006',
  '🐡 Rare creatures in Kanji Fishing · めずらしい生き物 · दुर्लभ जीवहरू',
  $t$During special events, rare creatures swim in the Kanji Fishing pond!

🎣 Catch one and answer its bonus question to keep it.
📖 Every creature you catch goes into your Collection book.
🐠 Put them in your aquarium for free, and show your friends.

――――――――――
特別イベントの間、漢字フィッシングの池にめずらしい生き物が出てきます!

🎣 つかまえてボーナス問題に答えると、自分のものになります。
📖 つかまえた生き物は「図かん」に集まります。
🐠 水そうに無料で入れて、友だちに見せよう。

――――――――――
विशेष कार्यक्रमको बेला कान्जी फिसिङको पोखरीमा दुर्लभ जीवहरू आउँछन्!

🎣 समातेर बोनस प्रश्नको उत्तर दिनुहोस् र आफ्नो बनाउनुहोस्।
📖 समातेका सबै जीव सङ्ग्रह पुस्तकमा जान्छन्।
🐠 एक्वेरियममा निःशुल्क राखेर साथीलाई देखाउनुहोस्।$t$,
  'announcement', 'site/special-creatures.jpg', 'everyone', 'draft', 'admin'
)
on conflict (id) do nothing;

-- --------------------------------------------------------------------
-- One "What's new" popup (shown once) with a button to the Events page
insert into public.popup_announcements (id, title, message, link_url, link_label, display_type, frequency, status)
values (
  '0e5a0041-0000-4000-8000-000000000002',
  '✨ What''s new on Gakuzen · 新しい機能 · नयाँ कुरा',
  $t$Decorate your aquarium, sell fish for credits, daily goals with a reward, a new Home page and rare creatures in Kanji Fishing! Open each one and tap "Show me how".

水そうのかざりつけ、魚を売る、ごほうび付きの今日の目標、新しいホーム、漢字フィッシングのめずらしい生き物!それぞれ開いて「使い方を見る」をタップしてね。

एक्वेरियम सजावट, माछा बेच्ने, पुरस्कारसहित दैनिक लक्ष्य, नयाँ होम र कान्जी फिसिङमा दुर्लभ जीव! हरेक खोलेर "कसरी गर्ने हेर्नुहोस्" थिच्नुहोस्।$t$,
  '/events',
  '✨ See what''s new',
  'until_closed',
  'once',
  'draft'
)
on conflict (id) do nothing;
