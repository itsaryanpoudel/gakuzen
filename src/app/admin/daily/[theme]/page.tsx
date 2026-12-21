import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { adminDailySaveItemAction, adminDailyStatusAction } from '@/app/actions/daily'
import { getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { THEME_EMOJI, isDailyTheme, type DailyItem } from '@/lib/daily/themes'
import { loadThemeParts } from '@/lib/daily/load'

export const dynamic = 'force-dynamic'

/** Admin → Daily life → one theme: read every word, fix it, then publish (per word, per part or the whole theme). */
export default async function AdminDailyThemePage({ params, searchParams }: { params: { theme: string }; searchParams: { ok?: string; error?: string } }) {
  if (!isDailyTheme(params.theme)) notFound()
  const theme = params.theme
  const { supabase } = await requireAdmin()
  const t = getT()
  const { parts, error } = await loadThemeParts(supabase, theme)
  const all = parts.flatMap((p) => p.items)
  const drafts = all.filter((i) => i.status === 'draft')
  const live = all.filter((i) => i.status === 'published')

  const statusForm = (items: DailyItem[], status: 'published' | 'draft', label: string, testid: string, look: string, anchor = '') =>
    items.length > 0 && (
      <form action={adminDailyStatusAction} className="inline">
        <input type="hidden" name="theme" value={theme} />
        <input type="hidden" name="status" value={status} />
        <input type="hidden" name="ids" value={items.map((i) => i.id).join(',')} />
        <input type="hidden" name="anchor" value={anchor} />
        <SubmitButton className={`rounded-full px-3 py-1.5 text-xs font-semibold ${look}`} data-testid={testid}>
          {label}
        </SubmitButton>
      </form>
    )
  const field = (it: DailyItem, name: keyof DailyItem, label: string, wide = false) => (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-0.5 block text-[11px] text-ink/55">{label}</span>
      <input name={name} defaultValue={(it[name] as string | null) ?? ''} className="input py-1.5 text-sm" lang={name.endsWith('ja') || name === 'kana' ? 'ja' : undefined} />
    </label>
  )

  return (
    <div className="max-w-4xl" data-testid="admin-daily-theme">
      <Link href="/admin/daily" className="text-sm text-ink/60 hover:text-ink">
        ← {t('anav.daily')}
      </Link>
      <h1 className="mt-1 font-heading text-2xl text-ink">
        {THEME_EMOJI[theme]} {t(`daily.theme.${theme}` as DictKey)}
      </h1>
      <p className="mt-1 text-sm text-ink/60">
        {t('adaily.themeIntro', { drafts: drafts.length, live: live.length })}{' '}
        <Link href={`/daily/${theme}`} className="font-semibold text-indigo underline" data-testid="adaily-preview">
          {t('adaily.preview')}
        </Link>
      </p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error ? <Warning>{t('err.not_set_up')}</Warning> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {statusForm(drafts, 'published', t('adaily.publishAll', { n: drafts.length }), 'adaily-publish-all', 'bg-correct text-white')}
        {statusForm(live, 'draft', t('adaily.draftAll', { n: live.length }), 'adaily-draft-all', 'bg-white text-ink ring-1 ring-sand')}
      </div>

      {parts.map((part, pi) => {
        const pd = part.items.filter((i) => i.status === 'draft')
        const pl = part.items.filter((i) => i.status === 'published')
        const anchor = `part-${pi + 1}`
        return (
          <section key={part.id} id={anchor} className="mt-6 scroll-mt-20" data-testid="adaily-part">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 flex-1 font-heading text-lg text-ink">
                {pi + 1}. {part.title_en} <span lang="ja" className="text-ink/50">{part.title_ja}</span>
                <span className="block text-xs font-normal text-ink/50">{part.title_ne}</span>
              </h2>
              {statusForm(pd, 'published', t('adaily.publishPart', { n: pd.length }), 'adaily-publish-part', 'bg-correct text-white', anchor)}
              {statusForm(pl, 'draft', t('adaily.draftPart'), 'adaily-draft-part', 'bg-white text-ink ring-1 ring-sand', anchor)}
            </div>
            <ul className="mt-2 space-y-2">
              {part.items.map((it) => (
                <li key={it.id} id={`item-${it.id}`} className="scroll-mt-20 rounded-xl bg-white p-3 text-sm shadow-sm ring-1 ring-sand" data-testid="adaily-item" data-status={it.status}>
                  <div className="flex flex-wrap items-start gap-3">
                    <span
                      className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${it.status === 'draft' ? 'bg-sun text-ink' : 'bg-correct/15 text-correct'}`}
                    >
                      {it.status === 'draft' ? t('daily.draft') : t('adaily.live')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p>
                        <b lang="ja" className="text-base">
                          {it.ja}
                        </b>{' '}
                        {it.kana && it.kana !== it.ja && (
                          <span lang="ja" className="text-ink/55">
                            （{it.kana}）
                          </span>
                        )}{' '}
                        — {it.meaning_en}
                        {it.meaning_ne && <span className="text-ink/60"> · {it.meaning_ne}</span>}
                      </p>
                      {it.example_ja && (
                        <p className="mt-0.5 text-xs text-ink/65">
                          <span lang="ja">{it.example_ja}</span> — {it.example_en}
                          {it.example_ne && <span className="text-ink/50"> · {it.example_ne}</span>}
                        </p>
                      )}
                      {it.note_en && (
                        <p className="mt-0.5 text-xs text-ink/55">
                          💡 {it.note_en}
                          {it.note_ne && <span className="text-ink/45"> · {it.note_ne}</span>}
                        </p>
                      )}
                    </div>
                    {it.status === 'draft'
                      ? statusForm([it], 'published', t('adaily.publish'), 'adaily-publish-item', 'bg-correct/10 text-correct', `item-${it.id}`)
                      : statusForm([it], 'draft', t('adaily.unpublish'), 'adaily-draft-item', 'bg-ink/5 text-ink/60', `item-${it.id}`)}
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-indigo" data-testid="adaily-edit">
                      ✏️ {t('adaily.edit')}
                    </summary>
                    <form action={adminDailySaveItemAction} className="mt-2 grid gap-2 sm:grid-cols-2">
                      <input type="hidden" name="theme" value={theme} />
                      <input type="hidden" name="id" value={it.id} />
                      {field(it, 'ja', t('adaily.fJa'))}
                      {field(it, 'kana', t('adaily.fKana'))}
                      {field(it, 'meaning_en', t('adaily.fMeaningEn'))}
                      {field(it, 'meaning_ne', t('adaily.fMeaningNe'))}
                      {field(it, 'example_ja', t('adaily.fExJa'), true)}
                      {field(it, 'example_en', t('adaily.fExEn'))}
                      {field(it, 'example_ne', t('adaily.fExNe'))}
                      {field(it, 'note_en', t('adaily.fNoteEn'))}
                      {field(it, 'note_ne', t('adaily.fNoteNe'))}
                      <div className="sm:col-span-2">
                        <SubmitButton className="rounded-full bg-indigo px-4 py-1.5 text-sm font-medium text-white" data-testid="adaily-save-item">
                          {t('adaily.save')}
                        </SubmitButton>
                      </div>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
