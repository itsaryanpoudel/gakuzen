/**
 * Interface text in English (default) and Nepali.
 *
 * - Only INTERFACE text lives here. Japanese question content is never
 *   translated, and question explanations come from the question bank
 *   (explanation_en / explanation_ne).
 * - A key missing from `ne` falls back to English automatically, so a
 *   missing translation shows English rather than something invented.
 * - To add a language later: add it to LANGS and add a dictionary.
 *
 * NOTE: The Nepali text was drafted by the developer and should be
 * reviewed by a native speaker (see docs/PROJECT_DECISIONS.md).
 */

export const LANGS = ['en', 'ne'] as const
export type Lang = (typeof LANGS)[number]
export const LANG_COOKIE = 'lang'

const en = {
  // navigation
  'nav.dashboard': 'Dashboard',
  'nav.jlpt': 'JLPT',
  'nav.notebook': 'Study Notebook',
  'nav.community': 'Activity & Leaderboard',
  'nav.profile': 'My Profile',
  'nav.history': 'Quiz History',
  'nav.settings': 'Settings',
  'nav.admin': 'Admin',
  'nav.logout': 'Log out',
  'nav.about': 'About',
  'nav.login': 'Already a member? Login here',
  'nav.register': 'Create Free Account',
  'nav.menu': 'Menu',

  // dashboard
  'dash.welcome': 'Welcome back, {name}',
  'dash.dailyBonus': 'Today’s login bonus: +{n} credits',
  'dash.growthLevel': 'Growth level',
  'dash.toNext': '{n} more lifetime credits to {level}',
  'dash.maxLevel': 'You have reached the highest level.',
  'dash.lifetime': 'Lifetime growth credits',
  'dash.balance': 'Credit balance (private)',
  'dash.completed': 'Quizzes completed',
  'dash.sections': 'Learning sections',
  'dash.recent': 'Recent results',
  'dash.noRecent': 'No quizzes yet — start with JLPT Preparation above.',
  'dash.viewAll': 'View all',
  'dash.comingSoon': 'Coming soon',
  'dash.start': 'Start',

  // sections
  'section.jlpt': 'JLPT Preparation',
  'section.jlpt.desc': 'Kanji readings and vocabulary from N5 to N1, or every level mixed.',
  'section.driving': 'Japanese Driving Test',
  'section.driving.desc': 'Practice for the Japanese driving-license written exam.',
  'section.daily_life': 'Daily Life in Japan',
  'section.daily_life.desc': 'Practical knowledge for everyday life in Japan.',

  // JLPT start page
  'jlpt.title': 'JLPT Practice',
  'jlpt.chooseLevel': 'Choose a level',
  'jlpt.chooseCategory': 'Choose a category',
  'jlpt.allLevels': 'All Levels',
  'jlpt.kanji': 'Kanji',
  'jlpt.vocabulary': 'Vocabulary',
  'jlpt.mixed': 'Kanji + Vocabulary',
  'jlpt.settings': '{count} questions · {seconds} seconds each',
  'jlpt.start': 'Start Quiz',
  'jlpt.notebookPractice': 'Or practice questions from your Study Notebook',

  // quiz
  'quiz.question': 'Question {n} of {total}',
  'quiz.instruction.reading': 'Choose the correct reading.',
  'quiz.instruction.meaning': 'Choose the correct meaning.',
  'quiz.skip': 'Skip',
  'quiz.next': 'Next Question',
  'quiz.finish': 'See Results',
  'quiz.correct': 'Correct!',
  'quiz.wrong': 'Not quite.',
  'quiz.skipped': 'Skipped.',
  'quiz.timeout': 'Sorry, time is up.',
  'quiz.correctAnswerIs': 'Correct answer: {answer}',
  'quiz.credits': '{n} credits',
  'quiz.saveNotebook': 'Save to Study Notebook',
  'quiz.saved': 'Saved to your Study Notebook',
  'quiz.autoSaved': 'Added to your Study Notebook for review',
  'quiz.seconds': '{n}s',
  'quiz.loading': 'Loading…',
  'quiz.error': 'Something went wrong. Please reload the page.',
  'quiz.notebookMode': 'Notebook practice (no credits)',
  'quiz.leave': 'Leave quiz',

  // results / history
  'result.title': 'Quiz complete',
  'result.score': 'You scored {score} out of {total}',
  'result.breakdown': '{correct} correct · {wrong} wrong · {skipped} skipped · {timeout} timed out',
  'result.credits': 'Credits from this quiz: {n}',
  'result.review': 'Review answers',
  'result.again': 'Take another quiz',
  'result.dashboard': 'Back to dashboard',
  'history.title': 'Quiz History',
  'history.empty': 'You haven’t taken any quizzes yet.',
  'history.abandoned': 'Not finished',
  'history.inProgress': 'In progress — continue',
  'history.yourAnswer': 'Your answer',

  // notebook
  'notebook.title': 'Study Notebook',
  'notebook.intro': 'Questions you missed are added automatically. You can also save questions you answered correctly.',
  'notebook.empty': 'Your notebook is empty. Missed and saved questions will appear here.',
  'notebook.practice': 'Practice my notebook',
  'notebook.show': 'Show answer',
  'notebook.hide': 'Hide answer',
  'notebook.remove': 'Remove',
  'notebook.missed': 'Missed',
  'notebook.saved': 'Saved',

  // community
  'community.title': 'Live Activity & Leaderboard',
  'community.activity': 'Recent activity',
  'community.noActivity': 'No completed quizzes yet.',
  'community.completed': 'completed',
  'community.leaderboard': 'Leaderboard',
  'community.rank.highest': 'Highest score',
  'community.rank.most': 'Most quizzes',
  'community.rank.average': 'Highest average',
  'community.filter.all': 'All Quizzes',
  'community.quizzes': 'Quizzes',
  'community.best': 'Best',
  'community.average': 'Average',
  'community.empty': 'No results for this filter yet.',
  'community.privacyNote': 'Only usernames and quiz results are shown. You can hide yourself in Settings.',

  // profile
  'profile.joined': 'Joined {date}',
  'profile.level': 'Growth level',
  'profile.totalQuizzes': 'Quizzes completed',
  'profile.totalQuestions': 'Questions answered',
  'profile.average': 'Average score',
  'profile.highest': 'Highest score',
  'profile.distribution': 'Score distribution',
  'profile.times': '{n} times',
  'profile.progress': 'Progress over time',
  'profile.noData': 'No completed quizzes yet.',
  'profile.achievements': 'Achievements',
  'profile.noAchievements': 'No achievements yet.',
  'profile.sections': 'Progress by section',
  'profile.notFound': 'This profile does not exist.',

  // settings
  'settings.title': 'Account Settings',
  'settings.language': 'Interface language',
  'settings.community': 'Show me in Live Activity and the Leaderboard',
  'settings.communityHelp': 'Only your username and quiz results are shown — never your name, email or credits.',
  'settings.save': 'Save settings',
  'settings.saved': 'Settings saved.',
  'settings.password': 'Change password',
  'settings.newPassword': 'New password',
  'settings.confirmPassword': 'Confirm new password',
  'settings.updatePassword': 'Update password',
  'settings.passwordUpdated': 'Password updated.',
  'settings.account': 'Account',
  'settings.username': 'Username',
  'settings.email': 'Email',

  // auth
  'auth.forgot': 'Forgot password?',
  'nav.rules': 'Quiz Rules & Levels',

  // rules page
  'rules.title': 'Quiz Rules & Growth Levels',
  'rules.quizTitle': 'How quizzes work',
  'rules.lock': 'Your first answer is final: it locks as soon as you tap it, and the timer stops.',
  'rules.skip': 'Skip shows the correct answer and costs a small penalty (smaller than a wrong answer).',
  'rules.timeout': 'If the timer reaches zero, the question counts as timed out and costs the same as a skip.',
  'rules.shuffle': 'Questions and answer choices are shuffled every time, and no question repeats within a quiz.',
  'rules.notebook': 'Questions you miss, skip or run out of time on are added to your Study Notebook automatically.',
  'rules.settingsTitle': 'Questions and time per level',
  'rules.level': 'Level',
  'rules.questions': 'Questions',
  'rules.seconds': 'Seconds each',
  'rules.creditsTitle': 'Credits',
  'rules.spendable': 'Credit balance: goes up and down with every answer. Only you can see it.',
  'rules.lifetime': 'Lifetime growth credits: only go up (correct answers and daily bonuses). Your growth level is based on these, so mistakes never lower your level.',
  'rules.daily': 'Daily login bonus: +{n} credits once per day (Japan time) when you open your dashboard.',
  'rules.correct': 'Correct',
  'rules.wrong': 'Wrong',
  'rules.skipCol': 'Skip / time-out',
  'rules.growthTitle': 'Growth levels',
  'rules.growthIntro': 'Your growth level rises as your lifetime credits grow. The table shows the total lifetime credits needed for each level, and roughly how many correct answers that takes at each JLPT level.',
  'rules.creditsNeeded': 'Lifetime credits',
  'rules.estimate': 'Correct answers needed (approx.)',
  'rules.estimateNote': 'Estimates count correct answers only, starting from zero, all at that JLPT level. Daily login bonuses get you there sooner, and wrong answers or skips never slow your growth.',
  'rules.you': 'You are here',
  'rules.yourCredits': 'Your lifetime growth credits: {n}',
  'auth.suspended': 'This account has been suspended. Please contact the administrator.',
}

export type DictKey = keyof typeof en
export type Dict = Record<DictKey, string>

const ne: Partial<Dict> = {
  'nav.dashboard': 'ड्यासबोर्ड',
  'nav.jlpt': 'JLPT',
  'nav.notebook': 'अध्ययन नोटबुक',
  'nav.community': 'गतिविधि र लिडरबोर्ड',
  'nav.profile': 'मेरो प्रोफाइल',
  'nav.history': 'क्विज इतिहास',
  'nav.settings': 'सेटिङ',
  'nav.admin': 'प्रशासन',
  'nav.logout': 'लग आउट',
  'nav.about': 'हाम्रो बारेमा',
  'nav.login': 'पहिले नै सदस्य हुनुहुन्छ? यहाँ लगइन गर्नुहोस्',
  'nav.register': 'निःशुल्क खाता बनाउनुहोस्',
  'nav.menu': 'मेनु',

  'dash.welcome': 'फेरि स्वागत छ, {name}',
  'dash.dailyBonus': 'आजको लगइन बोनस: +{n} क्रेडिट',
  'dash.growthLevel': 'वृद्धि स्तर',
  'dash.toNext': '{level} सम्म पुग्न अझै {n} आजीवन क्रेडिट',
  'dash.maxLevel': 'तपाईं सबैभन्दा उच्च स्तरमा पुग्नुभयो।',
  'dash.lifetime': 'आजीवन वृद्धि क्रेडिट',
  'dash.balance': 'क्रेडिट ब्यालेन्स (निजी)',
  'dash.completed': 'पूरा भएका क्विज',
  'dash.sections': 'सिकाइ खण्डहरू',
  'dash.recent': 'हालैका नतिजा',
  'dash.noRecent': 'अहिलेसम्म कुनै क्विज छैन — माथिको JLPT तयारीबाट सुरु गर्नुहोस्।',
  'dash.viewAll': 'सबै हेर्नुहोस्',
  'dash.comingSoon': 'छिट्टै आउँदैछ',
  'dash.start': 'सुरु गर्नुहोस्',

  'section.jlpt': 'JLPT तयारी',
  'section.jlpt.desc': 'N5 देखि N1 सम्मका कान्जी पठन र शब्दावली, वा सबै स्तर मिलाएर।',
  'section.driving': 'जापानी ड्राइभिङ परीक्षा',
  'section.driving.desc': 'जापानी ड्राइभिङ लाइसेन्सको लिखित परीक्षाको अभ्यास।',
  'section.daily_life': 'जापानमा दैनिक जीवन',
  'section.daily_life.desc': 'जापानको दैनिक जीवनका लागि व्यावहारिक ज्ञान।',

  'jlpt.title': 'JLPT अभ्यास',
  'jlpt.chooseLevel': 'स्तर छान्नुहोस्',
  'jlpt.chooseCategory': 'विधा छान्नुहोस्',
  'jlpt.allLevels': 'सबै स्तर',
  'jlpt.kanji': 'कान्जी',
  'jlpt.vocabulary': 'शब्दावली',
  'jlpt.mixed': 'कान्जी + शब्दावली',
  'jlpt.settings': '{count} प्रश्न · प्रत्येक {seconds} सेकेन्ड',
  'jlpt.start': 'क्विज सुरु गर्नुहोस्',
  'jlpt.notebookPractice': 'वा आफ्नो अध्ययन नोटबुकका प्रश्नहरू अभ्यास गर्नुहोस्',

  'quiz.question': 'प्रश्न {n} / {total}',
  'quiz.instruction.reading': 'सही पठन छान्नुहोस्।',
  'quiz.instruction.meaning': 'सही अर्थ छान्नुहोस्।',
  'quiz.skip': 'छोड्नुहोस्',
  'quiz.next': 'अर्को प्रश्न',
  'quiz.finish': 'नतिजा हेर्नुहोस्',
  'quiz.correct': 'सही!',
  'quiz.wrong': 'मिलेन।',
  'quiz.skipped': 'छोडियो।',
  'quiz.timeout': 'माफ गर्नुहोस्, समय सकियो।',
  'quiz.correctAnswerIs': 'सही उत्तर: {answer}',
  'quiz.credits': '{n} क्रेडिट',
  'quiz.saveNotebook': 'अध्ययन नोटबुकमा सेभ गर्नुहोस्',
  'quiz.saved': 'तपाईंको अध्ययन नोटबुकमा सेभ भयो',
  'quiz.autoSaved': 'दोहोर्याउनका लागि अध्ययन नोटबुकमा थपियो',
  'quiz.loading': 'लोड हुँदैछ…',
  'quiz.error': 'केही गडबड भयो। कृपया पेज रिलोड गर्नुहोस्।',
  'quiz.notebookMode': 'नोटबुक अभ्यास (क्रेडिट छैन)',
  'quiz.leave': 'क्विज छोड्नुहोस्',

  'result.title': 'क्विज पूरा भयो',
  'result.score': 'तपाईंले {total} मध्ये {score} अंक ल्याउनुभयो',
  'result.credits': 'यो क्विजबाट क्रेडिट: {n}',
  'result.review': 'उत्तरहरू हेर्नुहोस्',
  'result.again': 'अर्को क्विज लिनुहोस्',
  'result.dashboard': 'ड्यासबोर्डमा फर्कनुहोस्',
  'history.title': 'क्विज इतिहास',
  'history.empty': 'तपाईंले अहिलेसम्म कुनै क्विज लिनुभएको छैन।',
  'history.abandoned': 'पूरा भएन',
  'history.inProgress': 'जारी छ — जारी राख्नुहोस्',
  'history.yourAnswer': 'तपाईंको उत्तर',

  'notebook.title': 'अध्ययन नोटबुक',
  'notebook.intro': 'गलत भएका प्रश्नहरू आफैं थपिन्छन्। सही उत्तर दिएका प्रश्नहरू पनि सेभ गर्न सकिन्छ।',
  'notebook.empty': 'तपाईंको नोटबुक खाली छ। गलत र सेभ गरिएका प्रश्नहरू यहाँ देखिनेछन्।',
  'notebook.practice': 'मेरो नोटबुक अभ्यास गर्नुहोस्',
  'notebook.show': 'उत्तर देखाउनुहोस्',
  'notebook.hide': 'उत्तर लुकाउनुहोस्',
  'notebook.remove': 'हटाउनुहोस्',
  'notebook.missed': 'गलत',
  'notebook.saved': 'सेभ गरिएको',

  'community.title': 'प्रत्यक्ष गतिविधि र लिडरबोर्ड',
  'community.activity': 'हालैका गतिविधि',
  'community.noActivity': 'अहिलेसम्म कुनै क्विज पूरा भएको छैन।',
  'community.completed': 'पूरा गर्नुभयो',
  'community.leaderboard': 'लिडरबोर्ड',
  'community.rank.highest': 'सर्वोच्च अंक',
  'community.rank.most': 'धेरै क्विज',
  'community.rank.average': 'उच्च औसत',
  'community.filter.all': 'सबै क्विज',
  'community.quizzes': 'क्विज',
  'community.best': 'उत्कृष्ट',
  'community.average': 'औसत',
  'community.empty': 'यो फिल्टरमा अहिलेसम्म नतिजा छैन।',
  'community.privacyNote': 'प्रयोगकर्ता नाम र क्विज नतिजा मात्र देखाइन्छ। सेटिङमा गएर आफूलाई लुकाउन सकिन्छ।',

  'profile.joined': '{date} मा सामेल',
  'profile.level': 'वृद्धि स्तर',
  'profile.totalQuizzes': 'पूरा भएका क्विज',
  'profile.totalQuestions': 'उत्तर दिइएका प्रश्न',
  'profile.average': 'औसत अंक',
  'profile.highest': 'सर्वोच्च अंक',
  'profile.distribution': 'अंक वितरण',
  'profile.times': '{n} पटक',
  'profile.progress': 'समयसँगै प्रगति',
  'profile.noData': 'अहिलेसम्म कुनै क्विज पूरा भएको छैन।',
  'profile.achievements': 'उपलब्धिहरू',
  'profile.noAchievements': 'अहिलेसम्म कुनै उपलब्धि छैन।',
  'profile.sections': 'खण्ड अनुसार प्रगति',
  'profile.notFound': 'यो प्रोफाइल अवस्थित छैन।',

  'settings.title': 'खाता सेटिङ',
  'settings.language': 'इन्टरफेसको भाषा',
  'settings.community': 'मलाई प्रत्यक्ष गतिविधि र लिडरबोर्डमा देखाउनुहोस्',
  'settings.communityHelp': 'तपाईंको प्रयोगकर्ता नाम र क्विज नतिजा मात्र देखाइन्छ — नाम, इमेल वा क्रेडिट कहिल्यै होइन।',
  'settings.save': 'सेटिङ सेभ गर्नुहोस्',
  'settings.saved': 'सेटिङ सेभ भयो।',
  'settings.password': 'पासवर्ड परिवर्तन',
  'settings.newPassword': 'नयाँ पासवर्ड',
  'settings.confirmPassword': 'नयाँ पासवर्ड पुष्टि गर्नुहोस्',
  'settings.updatePassword': 'पासवर्ड अपडेट गर्नुहोस्',
  'settings.passwordUpdated': 'पासवर्ड अपडेट भयो।',
  'settings.account': 'खाता',
  'settings.username': 'प्रयोगकर्ता नाम',
  'settings.email': 'इमेल',

  'auth.forgot': 'पासवर्ड बिर्सनुभयो?',
  'nav.rules': 'क्विज नियम र स्तर',

  'rules.title': 'क्विज नियम र वृद्धि स्तर',
  'rules.quizTitle': 'क्विज कसरी चल्छ',
  'rules.lock': 'तपाईंको पहिलो उत्तर नै अन्तिम हो: थिच्नेबित्तिकै लक हुन्छ र टाइमर रोकिन्छ।',
  'rules.skip': 'छोड्दा सही उत्तर देखाइन्छ र सानो कटौती हुन्छ (गलत उत्तरभन्दा कम)।',
  'rules.timeout': 'टाइमर शून्यमा पुगेमा प्रश्न "समय सकियो" मानिन्छ र छोडेजत्तिकै कटौती हुन्छ।',
  'rules.shuffle': 'प्रश्न र उत्तरका विकल्पहरू हरेक पटक फेरबदल हुन्छन्, र एउटै क्विजमा प्रश्न दोहोरिँदैन।',
  'rules.notebook': 'गलत, छोडिएका वा समय सकिएका प्रश्नहरू आफैं तपाईंको अध्ययन नोटबुकमा थपिन्छन्।',
  'rules.settingsTitle': 'स्तर अनुसार प्रश्न र समय',
  'rules.level': 'स्तर',
  'rules.questions': 'प्रश्न',
  'rules.seconds': 'प्रत्येकको सेकेन्ड',
  'rules.creditsTitle': 'क्रेडिट',
  'rules.spendable': 'क्रेडिट ब्यालेन्स: हरेक उत्तरसँगै घटबढ हुन्छ। यो तपाईंले मात्र देख्नुहुन्छ।',
  'rules.lifetime': 'आजीवन वृद्धि क्रेडिट: बढ्ने मात्र हो (सही उत्तर र दैनिक बोनस)। तपाईंको वृद्धि स्तर यसैमा आधारित छ, त्यसैले गल्तीले स्तर कहिल्यै घट्दैन।',
  'rules.daily': 'दैनिक लगइन बोनस: ड्यासबोर्ड खोल्दा दिनमा एक पटक (जापान समय) +{n} क्रेडिट।',
  'rules.correct': 'सही',
  'rules.wrong': 'गलत',
  'rules.skipCol': 'छोडेको / समय सकिएको',
  'rules.growthTitle': 'वृद्धि स्तरहरू',
  'rules.growthIntro': 'आजीवन क्रेडिट बढ्दै जाँदा तपाईंको वृद्धि स्तर बढ्छ। तालिकामा प्रत्येक स्तरका लागि चाहिने कुल आजीवन क्रेडिट, र प्रत्येक JLPT स्तरमा त्यसका लागि लगभग कति सही उत्तर चाहिन्छ भनेर देखाइएको छ।',
  'rules.creditsNeeded': 'आजीवन क्रेडिट',
  'rules.estimate': 'चाहिने सही उत्तर (लगभग)',
  'rules.estimateNote': 'अनुमानमा शून्यबाट सुरु गरी त्यही JLPT स्तरका सही उत्तर मात्र गनिएको छ। दैनिक लगइन बोनसले छिटो पुर्‍याउँछ, र गलत उत्तर वा छोड्दा वृद्धि कहिल्यै ढिलो हुँदैन।',
  'rules.you': 'तपाईं यहाँ हुनुहुन्छ',
  'rules.yourCredits': 'तपाईंको आजीवन वृद्धि क्रेडिट: {n}',
  'auth.suspended': 'यो खाता निलम्बन गरिएको छ। कृपया प्रशासकलाई सम्पर्क गर्नुहोस्।',
}

const dictionaries: Record<Lang, Partial<Dict>> = { en, ne }

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value)
}

/** Full dictionary for a language, with English filling any gaps. */
export function getDictionary(lang: Lang): Dict {
  return { ...en, ...dictionaries[lang] } as Dict
}

/** Replaces {placeholders} in a dictionary string. */
export function format(text: string, values: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in values ? String(values[k]) : `{${k}}`))
}
