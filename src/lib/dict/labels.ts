// The interface text the dictionary page needs (read on the server, passed to the browser).
import type { PosGroup } from './search'

export const POS_KEYS = [
  'noun', 'verbIchidan', 'verbGodan', 'verbSuru', 'verbIrregular', 'adjI', 'adjNa', 'adjNo', 'adverb', 'expression',
  'particle', 'counter', 'suffix', 'prefix', 'pronoun', 'conjunction', 'interjection', 'auxiliary', 'number',
] as const satisfies readonly PosGroup[]

export const DICT_LABEL_KEYS = [
  'dict.title', 'dict.sub', 'dict.placeholder', 'dict.searchLabel', 'dict.clear', 'dict.try', 'dict.loading',
  'dict.loadError', 'dict.retry', 'dict.results', 'dict.resultsMore', 'dict.none', 'dict.noneTip', 'dict.kanjiTitle',
  'dict.wordsTitle', 'dict.on', 'dict.kun', 'dict.strokes', 'dict.grade', 'dict.jlpt', 'dict.also', 'dict.listen',
  'dict.englishNote', 'dict.emptyTitle', 'dict.emptyTip', 'dict.size', 'dict.lookUp', 'dict.credit',
  'dict.quickBar', 'dict.quickTitle', 'dict.openFull', 'dict.close', 'dict.webTitle', 'dict.webMore',
  ...POS_KEYS.map((k) => `dict.pos.${k}` as const),
] as const

export type DictLabels = Record<(typeof DICT_LABEL_KEYS)[number], string>
