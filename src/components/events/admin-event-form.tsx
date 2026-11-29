import { SubmitButton } from '@/components/ui/submit-button'
import { AudiencePicker, type PickClass, type PickStudent } from './audience-picker'
import { ConfirmationFields } from './confirmation-fields'
import { ImageField } from './image-field'
import { adminSaveEventAction } from '@/app/actions/events'
import { EVENT_CATEGORIES, eventImageUrl, isoToJstInput, type EventCategory } from '@/lib/events'

export interface AdminEventValues {
  id?: string
  title: string
  description: string
  category: EventCategory
  image_path: string | null
  reward_credits: number | null
  starts_at: string | null
  ends_at: string | null
  publish_at: string | null
  audience: string
  class_ids: string[]
  student_ids: string[]
  requires_confirmation: boolean
  confirm_by: string | null
  status: string
}

const CAT: Record<EventCategory, { icon: string; label: string; hint: string }> = {
  announcement: { icon: '📣', label: 'Announcement', hint: 'News or information' },
  event: { icon: '🎉', label: 'Event', hint: 'Something happening on a date' },
  challenge: { icon: '🏆', label: 'Challenge', hint: 'A goal, often with a prize' },
}

/** Create / edit form for admins (English, like the rest of the admin panel). */
export function AdminEventForm({
  values,
  classes,
  students,
}: {
  values: AdminEventValues
  classes: PickClass[]
  students: PickStudent[]
}) {
  const label = 'mb-1 block text-sm font-medium text-ink/80'
  return (
    <form action={adminSaveEventAction} className="space-y-5">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <fieldset>
        <legend className={label}>Category</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {EVENT_CATEGORIES.map((c) => (
            <label key={c} className="block cursor-pointer">
              <input type="radio" name="category" value={c} defaultChecked={values.category === c} className="peer sr-only" />
              <span className="flex h-full items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-sand transition peer-checked:bg-indigo/5 peer-checked:ring-2 peer-checked:ring-indigo peer-focus-visible:ring-2 peer-focus-visible:ring-indigo">
                <span className="text-2xl" aria-hidden="true">
                  {CAT[c].icon}
                </span>
                <span>
                  <span className="block text-sm font-medium text-ink">{CAT[c].label}</span>
                  <span className="block text-xs text-ink/50">{CAT[c].hint}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className={label}>Title</span>
        <input name="title" required maxLength={150} defaultValue={values.title} className="input" />
      </label>

      <label className="block">
        <span className={label}>Description</span>
        <textarea
          name="description"
          rows={6}
          maxLength={5000}
          defaultValue={values.description}
          className="input"
          placeholder="What students need to know. Line breaks are kept."
        />
      </label>

      <div className="grid gap-5 lg:grid-cols-2">
        <ImageField currentUrl={eventImageUrl(values.image_path)} />
        <label className="block">
          <span className={label}>Prize / reward (optional)</span>
          <div className="flex items-center gap-2">
            <input
              name="reward_credits"
              type="number"
              min={1}
              max={100000}
              step={1}
              inputMode="numeric"
              defaultValue={values.reward_credits ?? ''}
              className="input max-w-[10rem]"
            />
            <span className="text-sm text-ink/60">credits</span>
          </div>
          <span className="mt-1 block text-xs text-ink/50">
            Shown to students. You give it to the winners afterwards with “Give prize” (it uses the normal credit
            system, once per student).
          </span>
        </label>
      </div>

      <div className="rounded-xl bg-sand/15 p-3">
        <p className="mb-2 text-xs text-ink/60">Dates are in Japan time.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs text-ink/70">Start (optional)</span>
            <input type="datetime-local" name="starts_at" defaultValue={isoToJstInput(values.starts_at)} className="input text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-ink/70">End (optional)</span>
            <input type="datetime-local" name="ends_at" defaultValue={isoToJstInput(values.ends_at)} className="input text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-ink/70">Publication date (empty = now)</span>
            <input type="datetime-local" name="publish_at" defaultValue={isoToJstInput(values.publish_at)} className="input text-sm" />
          </label>
        </div>
        <p className="mt-2 text-xs text-ink/50">
          Students see it from the publication date. After the end date it moves to their “Past” list automatically.
        </p>
      </div>

      <AudiencePicker
        allowEveryone
        classes={classes}
        students={students}
        initial={{ audience: values.audience, classIds: values.class_ids, studentIds: values.student_ids }}
        labels={{
          sendTo: 'Target audience',
          everyone: 'Everyone',
          classes: 'Selected classes',
          students: 'Selected students',
          pickClasses: 'Choose one or more classes (students who join later see it too)',
          pickStudents: 'Choose students',
          search: 'Search by name, username or class',
          selected: '{n} selected',
          noClasses: 'No classes yet — create one in Classes.',
          noStudents: 'No students yet.',
          members: '{n} students',
        }}
      />

      <ConfirmationFields
        initialRequired={values.requires_confirmation}
        initialDeadline={isoToJstInput(values.confirm_by)}
        labels={{
          require: 'Confirmation required — students must press the orange “OK, got it” button',
          deadline: 'Confirmation deadline (optional, Japan time)',
        }}
      />

      <fieldset>
        <legend className={label}>Status</legend>
        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-sand/30 p-1">
          {[
            { v: 'draft', l: 'Draft', hint: 'only admins see it' },
            { v: 'published', l: 'Published', hint: 'visible to its audience' },
            { v: 'completed', l: 'Completed', hint: 'moved to “Past”' },
          ].map((s) => (
            <label key={s.v} className="cursor-pointer" title={s.hint}>
              <input type="radio" name="status" value={s.v} defaultChecked={values.status === s.v} className="peer sr-only" />
              <span className="block rounded-lg px-3 py-1.5 text-sm text-ink/60 transition peer-checked:bg-white peer-checked:font-medium peer-checked:text-indigo peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-indigo">
                {s.l}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-3 border-t border-sand pt-4">
        <SubmitButton className="rounded-xl bg-indigo px-6 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97] hover:bg-indigo/90">
          {values.id ? 'Save changes' : 'Create'}
        </SubmitButton>
      </div>
    </form>
  )
}
