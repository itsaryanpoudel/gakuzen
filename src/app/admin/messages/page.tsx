import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { timeAgo } from '@/lib/labels'
import { getDictionary } from '@/lib/i18n'
import { CONTACT_EMOJI, type AdminContactList, type ContactTopic } from '@/lib/contact'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { SubmitButton } from '@/components/ui/submit-button'
import { deleteContactMessageAction, setContactStatusAction } from './actions'

export const dynamic = 'force-dynamic'

const TABS = [
  { key: 'new', label: 'New' },
  { key: 'done', label: 'Done' },
  { key: 'all', label: 'All' },
] as const
const LANG_NAME = { en: 'English', ja: '日本語', ne: 'नेपाली' } as const
const en = getDictionary('en')
const topicName = (t: ContactTopic) => en[`contact.topic.${t}`]
const jst = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

/** Admin → Messages (migration 0027): what people sent on the Contact page. */
export default async function AdminMessagesPage({ searchParams }: { searchParams: { status?: string; ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const tab = TABS.some((x) => x.key === searchParams.status) ? (searchParams.status as 'new' | 'done' | 'all') : 'new'
  const { data, error } = await supabase.rpc('admin_contact_messages', { p_status: tab === 'all' ? null : tab })
  const list = data as AdminContactList | null
  const items = list?.items ?? []

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">Messages</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        Messages from the <Link href="/contact" className="text-indigo hover:underline">Contact page</Link>. Every admin gets a 🔔 for
        each new one. Reply from your own email (<b>Reply by email</b> opens it with their address), then press <b>Mark done</b>. Only
        admins can see these.
      </p>

      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? error.message : undefined)} />
      </div>

      <nav className="flex gap-2" data-testid="msg-tabs">
        {TABS.map((x) => (
          <Link
            key={x.key}
            href={`/admin/messages?status=${x.key}`}
            aria-current={tab === x.key ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === x.key ? 'bg-ink text-white' : 'bg-white text-ink/70 ring-1 ring-sand hover:bg-sand/30'}`}
            data-testid={`msg-tab-${x.key}`}
          >
            {x.label} <span className={tab === x.key ? 'text-white/70' : 'text-ink/40'}>{list?.counts?.[x.key] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-white px-4 py-10 text-center text-sm text-ink/60 ring-1 ring-sand" data-testid="msg-empty">
          {tab === 'new' ? 'No new messages. 🎉' : 'Nothing here yet.'}
        </p>
      ) : (
        <ul className="mt-6 space-y-4" data-testid="msg-list">
          {items.map((m) => {
            const subject = `Re: your message to Gakuzen (${topicName(m.topic)})`
            return (
              <li
                key={m.id}
                className={`rounded-2xl bg-white p-4 shadow-sm ring-1 sm:p-5 ${m.status === 'new' ? 'ring-indigo/30' : 'ring-sand'}`}
                data-testid="msg-item"
                data-id={m.id}
                data-status={m.status}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink/80 ring-1 ring-sand">
                        {CONTACT_EMOJI[m.topic]} {topicName(m.topic)}
                      </span>
                      {m.status === 'new' ? (
                        <span className="rounded-full bg-incorrect px-2 py-0.5 text-[10px] font-bold uppercase text-white">New</span>
                      ) : (
                        <span className="rounded-full bg-correct/10 px-2 py-0.5 text-[11px] font-semibold text-correct">
                          ✓ Done{m.done_by ? ` by @${m.done_by}` : ''}
                        </span>
                      )}
                      <span className="text-xs text-ink/50">{LANG_NAME[m.lang] ?? m.lang}</span>
                    </p>
                    <p className="mt-2 font-semibold text-ink">
                      {m.name}{' '}
                      {m.username ? (
                        <Link href={`/u/${encodeURIComponent(m.username)}`} className="font-normal text-indigo hover:underline">
                          @{m.username}
                        </Link>
                      ) : (
                        <span className="text-xs font-normal text-ink/50">(not logged in)</span>
                      )}
                    </p>
                    <p className="break-all text-sm text-ink/70" data-testid="msg-email">{m.email}</p>
                  </div>
                  <p className="shrink-0 text-right text-xs text-ink/50" title={jst(m.created_at)}>
                    {timeAgo(m.created_at)}
                    <br />
                    {jst(m.created_at)}
                  </p>
                </div>

                <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-paper px-4 py-3 text-sm leading-relaxed text-ink" data-testid="msg-text">
                  {m.message}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${encodeURIComponent(m.email).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}`}
                    className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90"
                    data-testid="msg-reply"
                  >
                    ✉️ Reply by email
                  </a>
                  <form action={setContactStatusAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="tab" value={tab} />
                    <input type="hidden" name="status" value={m.status === 'new' ? 'done' : 'new'} />
                    <SubmitButton
                      className="rounded-lg px-3 py-1.5 text-sm font-semibold text-ink ring-1 ring-sand hover:bg-sand/30"
                      data-testid={m.status === 'new' ? 'msg-done' : 'msg-reopen'}
                    >
                      {m.status === 'new' ? '✓ Mark done' : '↩ Mark as new'}
                    </SubmitButton>
                  </form>
                  <form action={deleteContactMessageAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="tab" value={tab} />
                    <ConfirmSubmit
                      message={`Delete this message from ${m.name}? This can't be undone.`}
                      className="rounded-lg px-3 py-1.5 text-sm font-semibold text-incorrect ring-1 ring-incorrect/30 hover:bg-incorrect/5"
                      data-testid="msg-delete"
                    >
                      Delete
                    </ConfirmSubmit>
                  </form>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
