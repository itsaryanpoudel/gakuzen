import type { Viewport } from 'next'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { GameWorld } from '@/components/game/game-world'
import { GameGate } from '@/components/game/game-gate'
import { hasGamePass } from '@/lib/game-pass'
import { HERO_KINDS, type BossNo, type GameLabels, type HeroKind, type ZoneKey } from '@/game/constants'
import { THEMES } from '@/game/themes'
import { readSave } from '@/game/save'

export const dynamic = 'force-dynamic'
// like a real game: no pinch / double-tap zoom, the game fits the screen itself
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover', themeColor: '#8fd3ff' }

const ZONES: ZoneKey[] = ['village', 'farm', 'forest', 'river', 'mountains', 'caves', 'harbor', 'castle', 'sky', 'treasure']
// a colour per player, picked from the user id so it stays the same
const COLORS = ['#e8590c', '#1c7ed6', '#2f9e44', '#ae3ec9', '#f08c00', '#d6336c', '#0c8599', '#5f3dc4']

/** Game World: the giant 2D treasure-hunt world (Phaser 3). Login required. */
export default async function GamePage() {
  const { user, profile, supabase } = await requireStudent()
  const t = getT()
  // still in testing: the test password first (checked on the server)
  if (!hasGamePass(user.id))
    return (
      <GameGate
        labels={{
          title: t('game.gateTitle'),
          help: t('game.gateHelp'),
          placeholder: t('game.gatePlaceholder'),
          enter: t('game.gateEnter'),
          wrong: t('game.gateWrong'),
          back: t('game.back'),
        }}
      />
    )
  // the hero's own name (0047); null = not chosen yet (or the SQL is not run yet)
  // (if the 0047 SQL is not run yet, play on without the name box)
  const { data: hero, error: heroErr } = await supabase.rpc('my_game_hero')
  const heroName = ((hero as { name?: string | null } | null)?.name ?? null) || null
  const namesReady = !heroErr
  // the race (0048): is its SQL run? (an unknown room → "not_in_room", a missing function → another error)
  const { error: raceErr } = await supabase.rpc('game_room_state', { p_room: '00000000-0000-0000-0000-000000000000' })
  const raceReady = namesReady && !!raceErr && raceErr.message.includes('not_in_room')
  // 💾 the saved solo game (0054); an error = the SQL is not run yet (no saving then)
  const { data: saved, error: saveErr } = await supabase.rpc('game_load')
  const labels = {
    ...Object.fromEntries(ZONES.map((z) => [`zone_${z}`, t(`game.zone.${z}`)])),
    ...Object.fromEntries(THEMES.map((th) => [`theme_${th.key}`, t(`game.theme.${th.key}` as Parameters<typeof t>[0])])),
    themeToday: t('game.themeToday'),
    underground: t('game.underground'),
    help: t('game.help'),
    backpack: t('game.backpack'),
    backpackEmpty: t('game.backpackEmpty'),
    gate_fire: t('game.gate.fire'),
    gate_water: t('game.gate.water'),
    gate_forest: t('game.gate.forest'),
    gate_thunder: t('game.gate.thunder'),
    gateSealed: t('game.gateSealed'),
    gateOpen: t('game.gateOpen'),
    guardDown: t('game.guardDown'),
    lastChance: t('game.lastChance'),
    heroDown: t('game.heroDown'),
    doorOpen: t('game.doorOpen'),
    jutsuWait: t('game.jutsuWait'),
    jutsuStyle: t('game.jutsuStyle'),
    jutsuDash: t('game.jutsuDash'),
    jutsuSmoke: t('game.jutsuSmoke'),
    jutsuLog: t('game.jutsuLog'),
    jutsuLeaves: t('game.jutsuLeaves'),
    jutsuShadow: t('game.jutsuShadow'),
    warpHome: t('game.warpHome'),
    round: t('game.round'),
    findWords: t('game.findWords'),
    roundGo: t('game.roundGo'),
    bagFull: t('game.bagFull'),
    tapToDrop: t('game.tapToDrop'),
    quest: t('game.quest'),
    fillTitle: t('game.fillTitle'),
    fillHelp: t('game.fillHelp'),
    close: t('game.close'),
    roundDone: t('game.roundDone'),
    nextRound: t('game.nextRound'),
    goDoor: t('game.goDoor'),
    questStep1: t('game.questStep1'),
    questStep2: t('game.questStep2'),
    questStep3: t('game.questStep3'),
    questFound: t('game.questFound'),
    questGo: t('game.questGo'),
    menuTitle: t('game.menuTitle'),
    start: t('game.start'),
    continueGame: t('game.continueGame'),
    newGame: t('game.newGame'),
    startOverTitle: t('game.startOverTitle'),
    startOverHelp: t('game.startOverHelp'),
    startOverYes: t('game.startOverYes'),
    startOverNo: t('game.startOverNo'),
    resumed: t('game.resumed'),
    multiplayer: t('game.multiplayer'),
    comingSoon: t('game.comingSoon'),
    settings: t('game.settings'),
    howTo: t('game.howTo'),
    backGakuzen: t('game.backGakuzen'),
    sound: t('game.sound'),
    on: t('game.on'),
    off: t('game.off'),
    music: t('game.music'),
    controls: t('game.controls'),
    easy: t('game.easy'),
    normal: t('game.normal'),
    easyHelp: t('game.easyHelp'),
    how1: t('game.how1'),
    how2: t('game.how2'),
    how3: t('game.how3'),
    how4: t('game.how4'),
    map: t('game.map'),
    youAreHere: t('game.youAreHere'),
    worldView: t('game.worldView'),
    worldTap: t('game.worldTap'),
    lockTitle: t('game.lockTitle'),
    chestInside: t('game.chestInside'),
    chestTapOpen: t('game.chestTapOpen'),
    chestFound: t('game.chestFound'),
    putInBag: t('game.putInBag'),
    leaveIt: t('game.leaveIt'),
    bagFullStep1: t('game.bagFullStep1'),
    bagFullStep2: t('game.bagFullStep2'),
    threwAway: t('game.threwAway'),
    lockAsk: t('game.lockAsk'),
    lockWrong: t('game.lockWrong'),
    iceTitle: t('game.iceTitle'),
    iceWrong: t('game.iceWrong'),
    iceFree: t('game.iceFree'),
    doorTitle: t('game.doorTitle'),
    lockWait: t('game.lockWait'),
    oniGuard: t('game.oniGuard'),
    oniCaught: t('game.oniCaught'),
    oniGulp: t('game.oniGulp'),
    oniBleh: t('game.oniBleh'),
    oniDown: t('game.oniDown'),
    guardCaught: t('game.guardCaught'),
    bossComing: t('game.bossComing'),
    bossRoar: t('game.bossRoar'),
    bossQuiz: t('game.bossQuiz'),
    bossRight: t('game.bossRight'),
    bossWrong: t('game.bossWrong'),
    bossBusy: t('game.bossBusy'),
    bossLostTitle: t('game.bossLostTitle'),
    bossLostHelp: t('game.bossLostHelp'),
    bossTryAgain: t('game.bossTryAgain'),
    bossContinue: t('game.bossContinue'),
    bossCrown: t('game.bossCrown'),
    bossNoCrown: t('game.bossNoCrown'),
    ...(Object.fromEntries(([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).flatMap((n) => [[`boss_${n}`, t(`game.boss.${n}`)], [`bossAtk_${n}`, t(`game.bossAtk.${n}`)]])) as Record<`boss_${BossNo}` | `bossAtk_${BossNo}`, string>),
    character: t('game.character'),
    chooseHero: t('game.chooseHero'),
    // the 20 heroes and their magic balls
    ...(Object.fromEntries(HERO_KINDS.flatMap((k) => [[`hero_${k}`, t(`game.hero.${k}`)], [`magic_${k}`, t(`game.magic.${k}`)]])) as Record<`hero_${HeroKind}` | `magic_${HeroKind}`, string>),
    nameSet: t('game.nameSet'),
    nameTitle: t('game.nameTitle'),
    raceTaken: t('game.raceTaken'),
    raceHave: t('game.raceHave'),
    raceFinished: t('game.raceFinished'),
    raceHurry: t('game.raceHurry'),
    raceResults: t('game.raceResults'),
    raceOk: t('game.raceOk'),
  } as GameLabels
  let h = 0
  for (const ch of user.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return (
    <GameWorld
      name={profile.username}
      color={COLORS[h % COLORS.length]}
      labels={labels}
      lang={getLang()}
      back={t('game.back')}
      quitText={{ title: t('game.quitTitle'), help: t('game.quitHelp'), no: t('game.quitNo'), yes: t('game.quitYes') }}
      menuText={{ back: t('game.backMenu'), title: t('game.backMenuTitle'), help: t('game.backMenuHelp'), yes: t('game.backMenuYes') }}
      loading={t('game.loading')}
      heroName={heroName}
      namesReady={namesReady}
      saves={!saveErr}
      saved={readSave(saved)}
      saveKey={user.id}
      raceText={
        raceReady
          ? {
              title: t('game.raceTitle'),
              help: t('game.raceHelp'),
              make: t('game.raceMake'),
              join: t('game.raceJoin'),
              codePh: t('game.raceCodePh'),
              code: t('game.raceCode'),
              share: t('game.raceShare'),
              waiting: t('game.raceWaiting'),
              start: t('game.raceStart'),
              leave: t('game.raceLeave'),
              hostStarts: t('game.raceHostStarts'),
              host: t('game.raceHost'),
              you: t('game.raceYou'),
              close: t('game.close'),
              errNotFound: t('game.raceErrNotFound'),
              errFull: t('game.raceErrFull'),
              errStarted: t('game.raceErrStarted'),
              errNet: t('game.raceErrNet'),
              freeze: t('game.raceFreeze'),
              freezeHelp: t('game.raceFreezeHelp'),
              on: t('game.raceOn'),
              off: t('game.raceOff'),
            }
          : null
      }
      nameText={{
        title: t('game.nameTitle'),
        help: t('game.nameHelp'),
        placeholder: t('game.namePlaceholder'),
        save: t('game.nameSave'),
        cancel: t('game.nameCancel'),
      }}
    />
  )
}
