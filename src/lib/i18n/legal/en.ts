import type { LegalTexts } from './index'

const CONTACT = '/contact?topic=question#form'

export const en: LegalTexts = {
  ui: {
    updated: 'Last updated: {date}',
    glance: 'At a glance',
    onThisPage: 'On this page',
    contactCta: 'Contact us',
    backToTop: 'Back to top',
    privacy: 'Privacy',
    terms: 'Terms',
    readOther: { privacy: 'Read the Privacy Policy', terms: 'Read the Terms and Conditions' },
  },

  // ───────────────────────────── Privacy Policy ─────────────────────────────
  privacy: {
    title: 'Privacy Policy',
    kicker: 'Your information, explained simply',
    intro:
      'This page explains what information Gakuzen keeps about you, why we keep it, who can see it, and what you can do about it. We have tried to write it in plain language.',
    glance: [
      { emoji: '🚫', title: 'No ads, no selling', text: 'We don’t show ads, and we don’t sell or rent your personal information to anyone.' },
      { emoji: '🍪', title: 'No tracking tools', text: 'No advertising or analytics cookies — only what is needed to log you in and remember your language.' },
      { emoji: '🔒', title: 'Members only', text: 'Your My Page can only be seen by people who are logged in, never by the whole internet.' },
      { emoji: '🙋', title: 'You’re in control', text: 'Change your settings at any time, and ask us for a copy of your data or to delete your account.' },
    ],
    sections: [
      {
        id: 'who-we-are',
        emoji: '🌸',
        title: 'Who we are',
        blocks: [
          {
            p: 'Gakuzen (学善) is a learning website for the Japanese-Language Proficiency Test (JLPT) and life in Japan. In this policy, “Gakuzen”, “we” and “us” mean the team that runs the website.',
          },
          { p: `If you have a question about your privacy, send us a message on the [Contact page](${CONTACT}).` },
        ],
      },
      {
        id: 'what-we-collect',
        emoji: '📋',
        title: 'What we collect',
        blocks: [
          {
            lead: 'We only collect what Gakuzen needs to work:',
            list: [
              '**Your account:** your first and last name, email address, password, country, the language you use, and the date you joined. Your username is made automatically from your first and last name. If you signed up with someone’s invitation code, we also record who invited you.',
              '**What you add to My Page:** your JLPT goal, the exam date you are aiming for, and your “About me” text (up to 160 characters) — only if you choose to add them.',
              '**Your learning:** the quizzes you take and each answer (right, wrong, skipped or out of time, and when you answered), your Study Notebook, flashcard progress, the days you studied, your credits, levels and badges, and your Kanji Fishing games, requests and special passes.',
              '**What you do with other people:** your friends and friend requests, the classes you join, the people you invite, the messages you write in meeting rooms, and when you press “OK, got it” on an announcement.',
              '**Messages to us:** when you use the Contact form, the name, email address, topic and message you send, and the language the page was in.',
              '**Technical information:** the last time you had a Gakuzen page open (to show who is online), your notifications, which pop-up messages you have already seen, and the cookies described below. Like most websites, the services that host Gakuzen may also keep technical logs (such as IP address, browser type and the time of a visit) to keep the site running and secure.',
            ],
          },
          { note: 'We don’t ask for your home address, phone number, date of birth, photos or payment details.' },
        ],
      },
      {
        id: 'how-we-use-it',
        emoji: '🎯',
        title: 'How we use it',
        blocks: [
          {
            list: [
              'To create your account, log you in and keep you logged in.',
              'To run quizzes, flashcards and games, and to show your progress, levels, badges and study streak.',
              'To make the features you use with other people work: My Page, friends, classes, invitations, meeting rooms, announcements and the Kanji Fishing ranking.',
              'To send the emails your account needs: confirming your email address and resetting your password. We don’t send newsletters or advertising emails.',
              'To answer the messages you send us on the Contact page. We reply by email.',
              'To keep Gakuzen fair and safe — for example limits against spam, checks for fake invitation sign-ups, and suspending accounts that break the [Terms](/terms).',
              'To find and fix problems, and to improve questions and features.',
            ],
          },
          { p: 'We don’t use your information for advertising, and we don’t sell or rent it to anyone.' },
        ],
      },
      {
        id: 'who-can-see-what',
        emoji: '👀',
        title: 'Who can see what',
        blocks: [
          {
            cards: [
              {
                emoji: '🌍',
                title: 'Anyone on the internet',
                text: 'Nothing from your account. Without logging in, people can only see public pages such as the home page, About, Contact, this policy and the Terms. (If someone types your invitation code when signing up, they see your username.)',
              },
              {
                emoji: '👥',
                title: 'Other members (logged in)',
                text: 'Your username, country flag and My Page: your level, quiz results and accuracy, badges, study streak, JLPT goal, “About me” and the date you joined. They never see your email address, your credits or your answers. Your name is not shown, but your username is made from it.',
              },
              {
                emoji: '🔎',
                title: 'Friend search and rankings',
                text: 'Members can find you in friend search (username, flag and level) unless you turn off “Allow friend requests”. Your username can appear in the weekly Kanji Fishing top 10 unless you turn off “Show me in Live Activity and the Leaderboard”.',
              },
              {
                emoji: '🤝',
                title: 'Your friends',
                text: 'Also when you were last active, your study streak and whether you studied today. Only people you have accepted as friends see this.',
              },
              {
                emoji: '🔗',
                title: 'The person who invited you',
                text: 'If you signed up with their invitation code, they see your full name, username, the date you joined and your current level.',
              },
              {
                emoji: '💬',
                title: 'Meeting rooms',
                text: 'The members of a room see the messages you write there, with your username and role. Admins decide who is in each room.',
              },
              {
                emoji: '🧑‍🏫',
                title: 'Teachers',
                text: 'Teachers can see Live Activity and the Leaderboard (usernames and quiz results only) unless you turn this off in Settings. The teacher of a class you have joined can also see your name, email address, level, credits, quiz history and answers, Study Notebook, and whether you are online right now. Teachers cannot change your data.',
              },
              {
                emoji: '🛡️',
                title: 'Admins',
                text: 'Gakuzen’s admins can see all account information and the messages sent through the Contact page, so they can run the site, help you and stop misuse. What admins do to accounts (such as changing credits, roles or classes, or suspending or deleting an account) is recorded in an admin log.',
              },
            ],
          },
        ],
      },
      {
        id: 'your-choices',
        emoji: '🎛️',
        title: 'Your choices',
        blocks: [
          {
            list: [
              'In **Settings** you can turn off “Show me in Live Activity and the Leaderboard” (this also hides you from the Kanji Fishing top 10), turn off “Allow friend requests”, change your language, country and password, edit your JLPT goal and “About me”, and join or leave a class.',
              'On the **Friends** page you can remove a friend at any time.',
              `You can’t change your name or email address yourself. To correct them, to get a copy of your data, or to delete your account, send us a message on the [Contact page](${CONTACT}). We may ask you to confirm that it is really you — for example by writing from the email address of your account.`,
            ],
          },
        ],
      },
      {
        id: 'cookies',
        emoji: '🍪',
        title: 'Cookies and storage on your device',
        blocks: [
          {
            lead: 'Gakuzen only uses the cookies it needs to work. There are no advertising or analytics cookies.',
            list: [
              '**Login cookies** from our login service (Supabase) keep you logged in.',
              '**Language cookie** remembers the language you chose, for one year.',
              '**Invitation cookie** remembers an invitation code for 30 days after you open someone’s invite link, so it is filled in when you sign up.',
              '**Preview cookie** (admins only) remembers that an admin is previewing the site as another role.',
            ],
          },
          {
            p: 'Your browser also keeps a few small settings on your device only — for example whether you closed the “Install app” message, which celebrations you have already seen, and whether Kanji Fishing sounds are muted. The installed app keeps an offline page and the logo, to show a message when you have no internet.',
          },
        ],
      },
      {
        id: 'services-we-use',
        emoji: '🧩',
        title: 'Services we use',
        blocks: [
          {
            lead: 'Two companies run parts of Gakuzen for us. They store and process data on our behalf:',
            list: [
              '**Supabase** — our database, login system and file storage. It also sends the emails for confirming your email address and resetting your password.',
              '**Vercel** — hosts the website and delivers its pages to you.',
            ],
          },
          {
            p: 'Their servers may be in a different country from yours. We don’t share your personal information with anyone else, unless the law requires us to.',
          },
        ],
      },
      {
        id: 'how-long-we-keep-it',
        emoji: '🗓️',
        title: 'How long we keep it',
        blocks: [
          {
            list: [
              'We keep your account and learning history for as long as your account exists.',
              'Notifications are shown for 60 days.',
              'Meeting room messages stay until an admin closes and erases the room. Before erasing a room, the admin downloads a copy of its conversation (a PDF). Admins can also delete single messages.',
              'Messages sent through the Contact form stay until an admin deletes them.',
              'When an account is deleted, its login, profile, quiz history, Study Notebook, credits, friends, class memberships and other learning data are deleted for good. A few things remain: the admin log’s records about the account (such as its username, the date it joined and the reason it was deleted), the messages it wrote in meeting rooms (with its username) until the room is erased, and the messages it sent through the Contact form.',
            ],
          },
        ],
      },
      {
        id: 'security',
        emoji: '🔐',
        title: 'How we protect it',
        blocks: [
          {
            list: [
              'Every page is sent over an encrypted connection (HTTPS).',
              'Your password is stored only in scrambled (hashed) form by our login service. Nobody at Gakuzen can see it.',
              'The database checks who is asking before it shows or changes anything, so each person can only reach what they are allowed to see.',
              'Admin actions on accounts are recorded.',
            ],
          },
          {
            p: 'No system is perfectly safe. Please use a strong password that you don’t use anywhere else, and never share your login.',
          },
        ],
      },
      {
        id: 'children-and-schools',
        emoji: '🎒',
        title: 'Children and schools',
        blocks: [
          {
            p: 'Many people who use Gakuzen are students. If you are under the legal age of adulthood where you live, please use Gakuzen with the permission of your parent or guardian.',
          },
          {
            p: 'When a school or teacher asks students to use Gakuzen, the teacher can see the information described above for the students in their classes. Schools are responsible for getting any permission they need from students or parents.',
          },
        ],
      },
      {
        id: 'your-rights',
        emoji: '✋',
        title: 'Your rights',
        blocks: [
          {
            p: `You can ask us at any time to see the information we keep about you, to correct it, or to delete your account. Depending on where you live, the law may give you more rights. Send us a message on the [Contact page](${CONTACT}) and we will help you as soon as we can.`,
          },
        ],
      },
      {
        id: 'changes',
        emoji: '🔄',
        title: 'Changes to this policy',
        blocks: [
          {
            p: 'If we change how Gakuzen uses information, we will update this page and the date at the top. For important changes, we will also tell you on the site.',
          },
        ],
      },
    ],
    contactTitle: 'Questions about your privacy?',
    contactBody: 'Send us a message — only the Gakuzen team reads it.',
  },

  // ─────────────────────────── Terms and Conditions ───────────────────────────
  terms: {
    title: 'Terms and Conditions',
    kicker: 'The rules, in plain language',
    intro:
      'These terms are the rules for using Gakuzen. By creating an account or using the website, you agree to them. Please read them together with our [Privacy Policy](/privacy).',
    glance: [
      { emoji: '🆓', title: 'Free to use', text: 'At the moment Gakuzen doesn’t charge anything, and there is nothing to buy.' },
      { emoji: '🪙', title: 'Credits are for learning', text: 'Credits have no money value and can’t be bought, sold or exchanged.' },
      { emoji: '🤝', title: 'Be kind and fair', text: 'No cheating, spam or bullying — in meeting rooms, friend requests or anywhere else.' },
      { emoji: '📚', title: 'Practice, not the real exam', text: 'Gakuzen is not connected with the official JLPT. Our questions are practice questions.' },
    ],
    sections: [
      {
        id: 'about-gakuzen',
        emoji: '🌸',
        title: 'About Gakuzen',
        blocks: [
          {
            p: 'Gakuzen (学善) helps you study for the Japanese-Language Proficiency Test (JLPT) and life in Japan, with quizzes, flashcards, a Study Notebook, levels and badges, Kanji Fishing, friends, classes and more. Other sections, such as the driving test and daily life in Japan, are still being prepared.',
          },
          {
            p: 'In these terms, “Gakuzen”, “we” and “us” mean the team that runs the website, and “you” means anyone who uses it. At the moment Gakuzen is free to use. If that ever changes, we will tell you clearly before you pay for anything.',
          },
        ],
      },
      {
        id: 'your-account',
        emoji: '👤',
        title: 'Your account',
        blocks: [
          {
            list: [
              'Give correct information when you sign up: your name and an email address that belongs to you. Your username is made from your name.',
              'Keep to one account. Don’t create extra accounts — for example to get around a suspension or to fake invitations.',
              'Keep your password secret and don’t let anyone else use your account. You are responsible for what happens on it. If you think someone else has used it, change your password and tell us.',
              'If you are under the legal age of adulthood where you live, you need the permission of your parent or guardian to use Gakuzen.',
            ],
          },
        ],
      },
      {
        id: 'fair-use',
        emoji: '✅',
        title: 'Using Gakuzen fairly',
        blocks: [
          {
            lead: 'Please don’t:',
            list: [
              'cheat — for example use programs or bots to answer quizzes or play games, or try to get credits in ways the site doesn’t intend;',
              'write anything rude, hateful, threatening or sexual, or anything that bullies or embarrasses someone — in your “About me”, in meeting rooms or anywhere else;',
              'share other people’s personal information without their permission;',
              'send spam, advertising or repeated messages through friend requests, meeting rooms or the Contact form;',
              'pretend to be someone else, such as a teacher, an admin or another student;',
              'try to get into accounts, pages or data that aren’t yours, or try to break, overload or get around the security of the website;',
              'copy, sell or republish Gakuzen’s questions or other content.',
            ],
          },
        ],
      },
      {
        id: 'what-you-write',
        emoji: '✍️',
        title: 'What you write',
        blocks: [
          {
            p: 'You are responsible for what you write on Gakuzen, such as your “About me” and your meeting room messages. Admins can delete meeting room messages, and can suspend accounts that break these terms.',
          },
          {
            p: 'What you write stays yours. You allow Gakuzen to store it and show it to the people who are meant to see it, as described in the [Privacy Policy](/privacy#who-can-see-what).',
          },
        ],
      },
      {
        id: 'credits',
        emoji: '🪙',
        title: 'Credits, levels and badges',
        blocks: [
          {
            list: [
              'You earn credits by answering questions correctly, from the daily bonus, by playing Kanji Fishing, and sometimes from events or admins. Credits can go down for wrong, skipped or timed-out answers.',
              'Some features cost credits — for example, playing Kanji Fishing.',
              'Credits can only be used on Gakuzen. They have no money value and can’t be bought, sold, given to another person or exchanged for money.',
              'We may change how credits, levels and badges work (for example, how many credits a level needs). Admins can correct credits that were given or taken by mistake.',
            ],
          },
        ],
      },
      {
        id: 'questions-and-the-jlpt',
        emoji: '📚',
        title: 'Our questions and the JLPT',
        blocks: [
          {
            list: [
              'The Japanese-Language Proficiency Test (JLPT) is run by the Japan Foundation and Japan Educational Exchanges and Services (JEES). Gakuzen is not part of, connected with, or approved by them.',
              'Our questions are practice questions written for Gakuzen. They are not real JLPT questions.',
              'We work hard to make our questions correct, but some may contain mistakes. If you find one, please [tell us](/contact?topic=problem#form).',
              'Exam dates and countdowns on Gakuzen are only a help. Always check the official dates and rules on the official JLPT website (jlpt.jp).',
              'Gakuzen can help you practise, but we can’t promise any exam result.',
            ],
          },
        ],
      },
      {
        id: 'our-content',
        emoji: '©️',
        title: 'Gakuzen’s content',
        blocks: [
          {
            p: 'The Gakuzen name and logo, the design of the website, and its questions, explanations and other content belong to Gakuzen or are used with permission. You may use them for your own study. Don’t copy, sell or publish them elsewhere without our written permission.',
          },
        ],
      },
      {
        id: 'teachers-and-schools',
        emoji: '🧑‍🏫',
        title: 'Teachers and schools',
        blocks: [
          {
            list: [
              'Teacher accounts are given by Gakuzen’s admins.',
              'Teachers may use what they see about their students only to teach and support them, and must keep it private.',
              'Students join a class with the teacher’s class code or are added by an admin, and can leave a class at any time in Settings.',
              'Schools that ask their students to use Gakuzen are responsible for getting any permission they need from students or parents.',
            ],
          },
        ],
      },
      {
        id: 'changes-and-availability',
        emoji: '🛠️',
        title: 'Changes and availability',
        blocks: [
          {
            p: 'Gakuzen is still growing. We may add, change or remove features, and the website may sometimes be unavailable — for example during updates. We will try to tell you about big changes in advance.',
          },
        ],
      },
      {
        id: 'suspending-or-closing',
        emoji: '🚪',
        title: 'Suspending or closing accounts',
        blocks: [
          {
            list: [
              'If someone breaks these terms, admins may suspend or delete their account. A suspended account can’t use Gakuzen until the suspension is lifted.',
              `You can stop using Gakuzen at any time. To delete your account, send us a message on the [Contact page](${CONTACT}).`,
            ],
          },
        ],
      },
      {
        id: 'our-responsibility',
        emoji: '⚖️',
        title: 'Our responsibility',
        blocks: [
          {
            p: 'We provide Gakuzen “as it is”. We do our best to keep it working, correct and safe, but we can’t promise that it will always be available or free of mistakes. As far as the law allows, Gakuzen is not responsible for losses caused by using the website or not being able to use it, including exam results. Nothing in these terms takes away rights that the law where you live gives you.',
          },
        ],
      },
      {
        id: 'changes-to-these-terms',
        emoji: '🔄',
        title: 'Changes to these terms',
        blocks: [
          {
            p: 'We may update these terms. When we do, we will change the date at the top of this page, and for important changes we will also tell you on the site. If you keep using Gakuzen after a change, you agree to the new terms.',
          },
        ],
      },
    ],
    contactTitle: 'Questions about these terms?',
    contactBody: 'Send us a message — we usually reply within 1–2 days.',
  },
}
