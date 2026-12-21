import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { deleteJlptExamAction, saveJlptExamAction, saveJlptGuideAction } from '@/app/admin/actions'
import { examStart } from '@/lib/jlpt-exams'

export const dynamic = 'force-dynamic'

interface Exam {
  id: string
  exam_date: string
  morning_start: string
  afternoon_start: string
  note: string | null
  apply_from?: string | null
  apply_until?: string | null
  fee_yen?: number | null
  voucher_from?: string | null
  results_from?: string | null
  guide_note?: string | null
}

const dateLabel = (d: string) =>
  new Date(`${d}T00:00:00+09:00`).toLocaleDateString('en-GB', {
    timeZone: 'Asia/Tokyo',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export default async function JlptExamsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const full = await supabase
    .from('jlpt_exams')
    .select('id, exam_date, morning_start, afternoon_start, note, apply_from, apply_until, fee_yen, voucher_from, results_from, guide_note')
    .order('exam_date')
  // Before migration 0057: no guide columns yet.
  const guideReady = !full.error
  const { data } = guideReady ? full : await supabase.from('jlpt_exams').select('id, exam_date, morning_start, afternoon_start, note').order('exam_date')
  const exams = (data ?? []) as Exam[]
  const now = Date.now()
  const isPast = (e: Exam) =>
    examStart({ date: e.exam_date, morning: e.morning_start.slice(0, 5), afternoon: e.afternoon_start.slice(0, 5) }, 'N5') < now
  const next = exams.find((e) => !isPast(e))

  const fields = (e?: Exam) => (
    <>
      <label className="block">
        <span className="mb-1 block text-xs text-ink/60">Exam date</span>
        <input type="date" name="exam_date" required defaultValue={e?.exam_date ?? ''} className="input py-1.5 text-sm" />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-ink/60">N1・N2 start</span>
        <input type="time" name="morning_start" required defaultValue={e?.morning_start.slice(0, 5) ?? '09:10'} className="input py-1.5 text-sm" />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-ink/60">N3・N4・N5 start</span>
        <input type="time" name="afternoon_start" required defaultValue={e?.afternoon_start.slice(0, 5) ?? '15:10'} className="input py-1.5 text-sm" />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-xs text-ink/60">Note (optional)</span>
        <input name="note" maxLength={200} defaultValue={e?.note ?? ''} className="input py-1.5 text-sm" placeholder="e.g. Official (JEES)" />
      </label>
    </>
  )

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">JLPT Exam Dates</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink/60">
        The JLPT page counts down to the next exam below (Japan time; in Japan N1/N2 start in the morning and N3–N5 in
        the afternoon). When an exam has started, the countdown moves to the next date by itself. If no future date is
        entered, it shows the usual date (first Sunday of July / December) marked “estimated”. Add each new official
        date when JEES announces it (jlpt.jp). Under each date, “Japan application guide” holds the numbers that change every
        exam (application period, fee, voucher, results) for the students’ “How to apply” page.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <form action={saveJlptExamAction} className="grid max-w-4xl gap-3 rounded-xl bg-sand/15 p-4 sm:grid-cols-6 sm:items-end">
        {fields()}
        <SubmitButton className="rounded-xl bg-indigo px-4 py-2 text-sm text-paper shadow-sm transition active:scale-[0.97] sm:col-span-6 sm:justify-self-start">
          + Add exam date
        </SubmitButton>
      </form>

      <ul className="mt-6 max-w-4xl space-y-3">
        {exams.length === 0 && <li className="text-sm text-ink/50">No exam dates yet.</li>}
        {exams.map((e) => (
          <li
            key={e.id}
            className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${e.id === next?.id ? 'ring-2 ring-indigo' : 'ring-sand'} ${isPast(e) ? 'opacity-60' : ''}`}
            data-testid="exam-row"
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <p className="font-medium text-ink">{dateLabel(e.exam_date)}</p>
              {e.id === next?.id && <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-xs text-indigo">Next — shown on the JLPT page</span>}
              {isPast(e) && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/50">Past</span>}
            </div>
            <form action={saveJlptExamAction} className="grid gap-3 sm:grid-cols-6 sm:items-end">
              <input type="hidden" name="id" value={e.id} />
              {fields(e)}
              <div className="flex gap-2 sm:col-span-6">
                <SubmitButton className="rounded-xl px-4 py-1.5 text-sm text-indigo ring-1 ring-indigo/30 hover:bg-indigo/5">Save</SubmitButton>
              </div>
            </form>
            {guideReady && (
              <details className="mt-3 rounded-xl bg-sand/15 p-3" open={!isPast(e)} data-testid="exam-guide">
                <summary className="cursor-pointer text-sm font-semibold text-ink">
                  📝 Japan application guide <span className="font-normal text-ink/50">(shown on “How to apply”; leave empty if not announced yet)</span>
                </summary>
                <form action={saveJlptGuideAction} className="mt-3 grid gap-3 sm:grid-cols-6 sm:items-end">
                  <input type="hidden" name="id" value={e.id} />
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs text-ink/60">Applications open</span>
                    <input type="date" name="apply_from" defaultValue={e.apply_from ?? ''} className="input py-1.5 text-sm" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs text-ink/60">Applications close</span>
                    <input type="date" name="apply_until" defaultValue={e.apply_until ?? ''} className="input py-1.5 text-sm" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs text-ink/60">Fee in Japan (yen)</span>
                    <input name="fee_yen" inputMode="numeric" defaultValue={e.fee_yen ?? ''} placeholder="e.g. 7500" className="input py-1.5 text-sm" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs text-ink/60">Exam voucher arrives (around)</span>
                    <input type="date" name="voucher_from" defaultValue={e.voucher_from ?? ''} className="input py-1.5 text-sm" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs text-ink/60">Results online from</span>
                    <input type="date" name="results_from" defaultValue={e.results_from ?? ''} className="input py-1.5 text-sm" />
                  </label>
                  <label className="block sm:col-span-6">
                    <span className="mb-1 block text-xs text-ink/60">Note for students (optional, e.g. “Applications close at 17:00”)</span>
                    <input name="guide_note" maxLength={300} defaultValue={e.guide_note ?? ''} className="input py-1.5 text-sm" />
                  </label>
                  <div className="sm:col-span-6">
                    <SubmitButton className="rounded-xl px-4 py-1.5 text-sm text-indigo ring-1 ring-indigo/30 hover:bg-indigo/5">Save guide</SubmitButton>
                  </div>
                </form>
              </details>
            )}
            <form action={deleteJlptExamAction} className="mt-2">
              <input type="hidden" name="id" value={e.id} />
              <ConfirmSubmit
                message={`Delete the exam on ${dateLabel(e.exam_date)}?`}
                className="rounded-xl px-4 py-1.5 text-sm text-incorrect ring-1 ring-incorrect/30 hover:bg-incorrect/5"
              >
                Delete
              </ConfirmSubmit>
            </form>
          </li>
        ))}
      </ul>
    </div>
  )
}
