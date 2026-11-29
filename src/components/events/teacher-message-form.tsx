import { SubmitButton } from '@/components/ui/submit-button'
import { AudiencePicker, type PickClass, type PickStudent } from './audience-picker'
import { ConfirmationFields } from './confirmation-fields'
import { teacherSaveMessageAction } from '@/app/actions/events'
import { isoToJstInput } from '@/lib/events'
import type { DictKey } from '@/lib/i18n'

export interface MessageValues {
  id?: string
  title: string
  description: string
  audience: string
  class_ids: string[]
  student_ids: string[]
  requires_confirmation: boolean
  confirm_by: string | null
  status: string
}

/** Teachers: a message (announcement) to their own classes or students. */
export function TeacherMessageForm({
  values,
  classes,
  students,
  t,
}: {
  values: MessageValues
  classes: PickClass[]
  students: PickStudent[]
  t: (k: DictKey, v?: Record<string, string | number>) => string
}) {
  const label = 'mb-1 block text-sm font-medium text-ink/80'
  const sent = values.status !== 'draft' && !!values.id
  return (
    <form action={teacherSaveMessageAction} className="space-y-5">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <label className="block">
        <span className={label}>{t('msg.fTitle')}</span>
        <input name="title" required maxLength={150} defaultValue={values.title} className="input" />
      </label>
      <label className="block">
        <span className={label}>{t('msg.fBody')}</span>
        <textarea name="description" rows={5} maxLength={5000} defaultValue={values.description} className="input" />
      </label>
      <AudiencePicker
        allowEveryone={false}
        classes={classes}
        students={students}
        initial={{ audience: values.audience, classIds: values.class_ids, studentIds: values.student_ids }}
        labels={{
          sendTo: t('msg.sendTo'),
          classes: t('msg.toClasses'),
          students: t('msg.toStudents'),
          pickClasses: t('msg.pickClasses'),
          pickStudents: t('msg.pickStudents'),
          search: t('msg.search'),
          selected: t('msg.selected', { n: '{n}' }),
          noClasses: t('teacher.noClasses'),
          noStudents: t('msg.noRecipients'),
          members: t('teacher.members', { n: '{n}' }),
        }}
      />
      <ConfirmationFields
        initialRequired={values.requires_confirmation}
        initialDeadline={isoToJstInput(values.confirm_by)}
        labels={{ require: t('msg.requireOk'), deadline: t('msg.deadline') }}
      />
      <div className="flex flex-wrap gap-3 border-t border-sand pt-4">
        {sent ? (
          <SubmitButton name="status" value="published" className="rounded-xl bg-indigo px-6 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]">
            {t('msg.save')}
          </SubmitButton>
        ) : (
          <>
            <SubmitButton name="status" value="published" className="rounded-xl bg-indigo px-6 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]">
              📣 {t('msg.sendNow')}
            </SubmitButton>
            <SubmitButton name="status" value="draft" className="rounded-xl px-5 py-2.5 text-sm text-ink/80 ring-1 ring-sand transition hover:bg-sand/30 active:scale-[0.97]">
              {t('msg.saveDraft')}
            </SubmitButton>
          </>
        )}
      </div>
    </form>
  )
}
