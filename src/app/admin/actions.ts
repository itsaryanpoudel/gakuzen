'use server'

// Admin actions. Every one of these calls a database function that checks
// again that the caller is an active administrator — the checks here are
// only for friendly messages.

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'
import {
  diffQuestions,
  fingerprint,
  parseCsv,
  toCsvUrl,
  validateRows,
  type DbQuestion,
  type ImportDiff,
  type RowError,
} from '@/lib/questions/sheet'
import { BUILTIN_SOURCE } from '@/lib/questions/sources'
import { drainPush } from '@/lib/push-server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const str = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim()
const int = (fd: FormData, key: string) => {
  const n = Number(str(fd, key))
  return Number.isInteger(n) ? n : NaN
}
function back(path: string, params: Record<string, string>): never {
  const q = new URLSearchParams(params).toString()
  redirect(`${path}${q ? `?${q}` : ''}`)
}

// ---------------------------------------------------------------- students

export async function setStudentStatusAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const status = str(fd, 'status')
  const path = `/admin/students/${id}`
  if (!UUID.test(id) || !['active', 'suspended'].includes(status)) back(path, { error: 'Invalid request.' })
  const { error } = await supabase.rpc('admin_set_student_status', {
    p_user: id,
    p_status: status,
    p_reason: str(fd, 'reason'),
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: status === 'suspended' ? 'Account suspended.' : 'Account reactivated.' })
}

export async function deleteStudentAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const path = `/admin/students/${id}`
  if (!UUID.test(id)) back(path, { error: 'Invalid request.' })
  const { error } = await supabase.rpc('admin_delete_student', {
    p_user: id,
    p_confirm_username: str(fd, 'confirm_username'),
    p_reason: str(fd, 'reason'),
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath('/admin/students')
  back('/admin/students', { ok: 'Account permanently deleted.' })
}

// ---------------------------------------------------------------- credits

export async function adjustCreditsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const path = `/admin/students/${id}`
  const amount = int(fd, 'amount')
  const kind = str(fd, 'kind')
  if (!UUID.test(id) || !['add', 'deduct'].includes(kind)) back(path, { error: 'Invalid request.' })
  if (!(amount > 0)) back(path, { error: 'Please enter a whole number greater than 0.' })
  const { error } = await supabase.rpc('admin_adjust_credits', {
    p_user: id,
    p_kind: kind,
    p_amount: amount,
    p_reason: str(fd, 'reason'),
    p_count_toward_growth: fd.get('count_toward_growth') === 'on',
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: kind === 'add' ? `Added ${amount} credits.` : `Deducted ${amount} credits.` })
}

export async function editCreditTransactionAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const student = str(fd, 'student')
  const path = `/admin/students/${student}`
  const id = str(fd, 'transaction')
  const spendable = int(fd, 'spendable_delta')
  const lifetime = int(fd, 'lifetime_delta')
  if (!UUID.test(id) || Number.isNaN(spendable) || Number.isNaN(lifetime)) {
    back(path, { error: 'Please enter whole numbers.' })
  }
  const { error } = await supabase.rpc('admin_edit_credit_transaction', {
    p_id: id,
    p_spendable_delta: spendable,
    p_lifetime_delta: lifetime,
    p_reason: str(fd, 'reason'),
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: 'Credit entry updated.' })
}

export async function deleteCreditTransactionAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const student = str(fd, 'student')
  const path = `/admin/students/${student}`
  const id = str(fd, 'transaction')
  if (!UUID.test(id)) back(path, { error: 'Invalid request.' })
  const { error } = await supabase.rpc('admin_delete_credit_transaction', {
    p_id: id,
    p_reason: str(fd, 'reason'),
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: 'Credit entry deleted and balance recalculated.' })
}

// ---------------------------------------------------------------- settings

const SCOPES = ['N5', 'N4', 'N3', 'N2', 'N1', 'ALL']
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']

export async function saveQuizSettingsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/settings/quiz'
  const settings = SCOPES.map((scope) => ({
    scope,
    question_count: int(fd, `${scope}_count`),
    seconds_per_question: int(fd, `${scope}_seconds`),
    grammar_seconds: int(fd, `${scope}_grammar_seconds`),
  }))
  for (const s of settings) {
    if (!(s.question_count >= 1 && s.question_count <= 100)) back(path, { error: `${s.scope}: questions must be 1–100.` })
    if (!(s.seconds_per_question >= 3 && s.seconds_per_question <= 600)) back(path, { error: `${s.scope}: seconds must be 3–600.` })
    if (!(s.grammar_seconds >= 3 && s.grammar_seconds <= 600)) back(path, { error: `${s.scope}: sentence seconds must be 3–600.` })
  }
  const { error } = await supabase.rpc('admin_update_quiz_settings', { p_settings: settings })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: 'Quiz settings saved. They apply to quizzes started from now on.' })
}

export async function saveCreditRulesAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/settings/credits'
  const rules = LEVELS.map((level) => ({
    level,
    correct_reward: int(fd, `${level}_correct`),
    wrong_penalty: int(fd, `${level}_wrong`),
    skip_penalty: int(fd, `${level}_skip`),
  }))
  for (const r of rules) {
    if ([r.correct_reward, r.wrong_penalty, r.skip_penalty].some((n) => !(n >= 0 && n <= 10000))) {
      back(path, { error: `${r.level}: values must be whole numbers from 0 to 10000.` })
    }
    if (!(r.skip_penalty < r.wrong_penalty || (r.skip_penalty === 0 && r.wrong_penalty === 0))) {
      back(path, { error: `${r.level}: the skip penalty must be smaller than the wrong-answer penalty.` })
    }
  }
  const bonus = int(fd, 'daily_login_bonus')
  if (!(bonus >= 0 && bonus <= 10000)) back(path, { error: 'Daily login bonus must be 0–10000.' })
  const { error } = await supabase.rpc('admin_update_credit_rules', {
    p_rules: rules,
    p_daily_login_bonus: bonus,
    p_mark_confirmed: fd.get('confirmed') === 'on',
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: 'Credit settings saved. Past credit records are not changed.' })
}

// ---------------------------------------------------------------- welcome animation

export async function saveWelcomeSettingsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/settings/welcome'
  const on = fd.get('welcome_enabled') === 'on'
  const seconds = int(fd, 'welcome_seconds')
  const hours = int(fd, 'welcome_every_hours')
  if (!(seconds >= 2 && seconds <= 10)) back(path, { error: 'The length must be a whole number of seconds from 2 to 10.' })
  if (!(hours >= 1 && hours <= 168)) back(path, { error: 'How often must be a whole number of hours from 1 to 168 (one week).' })
  const { error } = await supabase.rpc('admin_set_welcome_settings', { p_enabled: on, p_seconds: seconds, p_every_hours: hours })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/dashboard')
  back(path, {
    ok: on
      ? `Saved: the welcome animation lasts ${seconds} second${seconds === 1 ? '' : 's'} and plays at most once every ${hours} hour${hours === 1 ? '' : 's'} per student.`
      : 'Saved: the welcome animation is turned off for everyone.',
  })
}

// ---------------------------------------------------------------- aquarium (0030)

export async function saveAquariumSettingsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/aquarium'
  const t = getT()
  const fish = int(fd, 'fish_cost')
  const feed = int(fd, 'feed_cost')
  const hours = int(fd, 'feed_hours')
  const max = int(fd, 'max_hours')
  if (!(fish >= 0 && fish <= 100000)) back(path, { error: t('aaq.err.fish') })
  if (!(feed >= 0 && feed <= 10000)) back(path, { error: t('aaq.err.feed') })
  if (!(hours >= 1 && hours <= 168)) back(path, { error: t('aaq.err.hours') })
  if (!(max >= 1 && max <= 720) || max < hours) back(path, { error: t('aaq.err.max') })
  const { error } = await supabase.rpc('admin_set_aquarium_settings', { p_fish_cost: fish, p_feed_cost: feed, p_feed_hours: hours, p_max_hours: max })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/aquarium')
  back(path, { ok: t('aaq.ok', { fish, feed, hours, max }) })
}

/** Admin → Aquarium → Selling fish (migration 0038): prices by level / rarity, golden ×, sales a day. */
export async function saveAquariumSellAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/aquarium'
  const t = getT()
  const keys = ['N5', 'N4', 'N3', 'N2', 'N1', 'common', 'rare', 'epic', 'legendary']
  const prices = Object.fromEntries(keys.map((k) => [k, int(fd, `sell_${k}`)]))
  const goldenX = int(fd, 'sell_golden_x')
  const perDay = int(fd, 'sell_per_day')
  if (Object.values(prices).some((n) => !(n >= 0 && n <= 100000)) || !(goldenX >= 1 && goldenX <= 10) || !(perDay >= -1 && perDay <= 100)) {
    back(path, { error: t('aaq.sellErr') })
  }
  const { error } = await supabase.rpc('admin_set_aquarium_sell', { p_prices: prices, p_golden_x: goldenX, p_per_day: perDay })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/aquarium')
  back(path, { ok: perDay > 0 ? t('aaq.sellOk', { n: perDay }) : t('aaq.sellOff') })
}

/** Admin → Aquarium → Decorations (migration 0040): one item's price and on/off. */
export async function saveDecorItemAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/aquarium'
  const t = getT()
  const key = String(fd.get('key') ?? '')
  const price = int(fd, 'price')
  if (!/^[a-z_]{2,30}$/.test(key) || !(price >= 0 && price <= 100000)) back(path, { error: friendlyError({ message: 'invalid_request' }) })
  const { error } = await supabase.rpc('admin_set_decor', { p_key: key, p_price: price, p_active: fd.get('active') === 'on' })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/aquarium')
  back(path, { ok: t('aaq.decOk') })
}

// ---------------------------------------------------------------- growth levels

export interface GrowthLevelInput {
  level: number
  name: string
  min_lifetime_credits: number
}

export async function previewGrowthLevelsAction(
  levels: GrowthLevelInput[]
): Promise<{ data?: { level: number; students: number }[]; error?: string }> {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.rpc('admin_preview_growth_levels', { p_levels: levels })
  if (error) return { error: friendlyError(error) }
  return { data: (data ?? []).map((r: { level: number; students: number }) => ({ level: r.level, students: Number(r.students) })) }
}

export async function saveGrowthLevelsAction(
  levels: GrowthLevelInput[],
  confirmed: boolean
): Promise<{ ok?: true; error?: string }> {
  const { supabase } = await requireAdmin()
  const { error } = await supabase.rpc('admin_save_growth_levels', {
    p_levels: levels,
    p_mark_confirmed: confirmed,
  })
  if (error) return { error: friendlyError(error) }
  revalidatePath('/admin/growth')
  return { ok: true }
}

// ---------------------------------------------------------------- questions

export interface ImportPreview {
  sourceUrl: string
  csvUrl: string
  total: number
  errors: RowError[]
  diff: Omit<ImportDiff, 'unchanged'> & { unchanged: number }
  fingerprint: string
}

async function loadSheet(sourceUrl: string) {
  if (sourceUrl === BUILTIN_SOURCE) {
    const { BUILTIN_QUESTIONS_CSV } = await import('@/lib/questions/builtin')
    const { questions, errors } = validateRows(parseCsv(BUILTIN_QUESTIONS_CSV))
    return { csvUrl: BUILTIN_SOURCE, questions, errors }
  }
  const csvUrl = toCsvUrl(sourceUrl)
  if (!/^https:\/\//.test(csvUrl)) throw new Error('Please enter an https:// link.')
  let res: Response
  try {
    res = await fetch(csvUrl, { cache: 'no-store', redirect: 'follow' })
  } catch {
    throw new Error('Could not reach that link.')
  }
  if (!res.ok) {
    throw new Error(
      `The link returned an error (${res.status}). For Google Sheets, share the sheet as "Anyone with the link can view", or use File → Share → Publish to web → CSV.`
    )
  }
  const text = await res.text()
  if (/^\s*<(!doctype|html)/i.test(text)) {
    throw new Error(
      'The link returned a web page instead of CSV data. Share the sheet as "Anyone with the link can view", or publish it to the web as CSV.'
    )
  }
  const { questions, errors } = validateRows(parseCsv(text))
  return { csvUrl, questions, errors }
}

export async function previewImportAction(sourceUrl: string): Promise<{ data?: ImportPreview; error?: string }> {
  const { supabase } = await requireAdmin()
  try {
    const { csvUrl, questions, errors } = await loadSheet(sourceUrl)
    // Read the bank in pages: Supabase returns at most 1,000 rows per request,
    // and the bank is far bigger than that.
    const dbRows: DbQuestion[] = []
    for (let from = 0; from < 100_000; from += 1000) {
      const { data, error } = await supabase
        .from('questions')
        .select('id, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en, explanation_ne, is_active')
        .eq('section', 'jlpt')
        .order('id')
        .range(from, from + 999)
      if (error) return { error: friendlyError(error) }
      dbRows.push(...((data ?? []) as DbQuestion[]))
      if (!data || data.length < 1000) break
    }
    const diff = diffQuestions(questions, dbRows)
    return {
      data: {
        sourceUrl,
        csvUrl,
        total: questions.length,
        errors,
        diff,
        fingerprint: await fingerprint(questions),
      },
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Could not read the sheet.' }
  }
}

export async function applyImportAction(
  sourceUrl: string,
  expectedFingerprint: string
): Promise<{ data?: { new: number; updated: number; deactivated: number }; error?: string }> {
  const { supabase } = await requireAdmin()
  try {
    const { questions, errors } = await loadSheet(sourceUrl)
    if (errors.length) return { error: 'The sheet has errors. Fix them and preview again.' }
    if (questions.length === 0) return { error: 'The sheet has no questions.' }
    if ((await fingerprint(questions)) !== expectedFingerprint) {
      return { error: 'The sheet changed since the preview. Please preview again before applying.' }
    }
    const { data, error } = await supabase.rpc('admin_apply_question_import', {
      p_rows: questions,
      p_source_url: sourceUrl,
      p_section: 'jlpt',
    })
    if (error) return { error: friendlyError(error) }
    revalidatePath('/admin/questions')
    return { data }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Could not read the sheet.' }
  }
}

// ---------------------------------------------------------------- teachers & classes

export async function setRoleAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const role = str(fd, 'role')
  const path = `/admin/students/${id}`
  if (!UUID.test(id) || !/^[a-z][a-z0-9_]{1,29}$/.test(role) || role === 'admin') back(path, { error: 'Invalid request.' })
  const { error } = await supabase.rpc('admin_set_role', { p_user: id, p_role: role })
  if (error) back(path, { error: error.message.includes('cannot_change_admin') ? 'Admin accounts can only be changed in the SQL Editor.' : friendlyError(error) })
  revalidatePath(path)
  const names: Record<string, string> = { student: 'a student', senior: 'a senior', teacher: 'a teacher', subadmin: 'a sub-admin' }
  back(path, { ok: `This account is now ${names[role] ?? role}.` })
}

export async function adminCreateClassAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const teacher = str(fd, 'teacher')
  if (!UUID.test(teacher)) back('/admin/classes', { error: 'Please choose a teacher.' })
  const { data, error } = await supabase.rpc('admin_create_class', { p_teacher: teacher, p_name: str(fd, 'name') })
  if (error || !data) back('/admin/classes', { error: friendlyError(error) })
  revalidatePath('/admin/classes')
  back(`/admin/classes/${data}`, { ok: 'Class created.' })
}

export async function adminAddToClassAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const path = `/admin/classes/${id}`
  if (!UUID.test(id)) back('/admin/classes', { error: 'Invalid request.' })
  const { error } = await supabase.rpc('admin_class_add_student', { p_class: id, p_username: str(fd, 'username') })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: `Added ${str(fd, 'username')} to the class.` })
}

export async function adminRemoveFromClassAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const student = str(fd, 'student')
  const path = `/admin/classes/${id}`
  if (!UUID.test(id) || !UUID.test(student)) back(path, { error: 'Invalid request.' })
  const { error } = await supabase.rpc('teacher_remove_student', { p_class: id, p_student: student })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: 'Student removed from the class.' })
}

export async function adminDeleteClassAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  if (!UUID.test(id) || fd.get('confirm') !== 'on') back(`/admin/classes/${id}`, { error: 'Tick the box to confirm.' })
  const { error } = await supabase.rpc('teacher_delete_class', { p_class: id })
  if (error) back(`/admin/classes/${id}`, { error: friendlyError(error) })
  revalidatePath('/admin/classes')
  back('/admin/classes', { ok: 'Class deleted. Students’ own data was not changed.' })
}

// ---------------------------------------------------------------- JLPT exam dates

const TIME = /^\d{2}:\d{2}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export async function saveJlptExamAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/jlpt-exams'
  const id = str(fd, 'id')
  const date = str(fd, 'exam_date')
  const morning = str(fd, 'morning_start')
  const afternoon = str(fd, 'afternoon_start')
  if (id && !UUID.test(id)) back(path, { error: 'Invalid request.' })
  if (!DATE.test(date) || !TIME.test(morning) || !TIME.test(afternoon)) {
    back(path, { error: 'Please enter the exam date and both start times.' })
  }
  const { error } = await supabase.rpc('admin_save_jlpt_exam', {
    p_id: id || null,
    p_date: date,
    p_morning: morning,
    p_afternoon: afternoon,
    p_note: str(fd, 'note'),
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/jlpt')
  back(path, { ok: id ? 'Exam date updated.' : 'Exam date added.' })
}

export async function saveJlptGuideAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/jlpt-exams'
  const id = str(fd, 'id')
  if (!UUID.test(id)) back(path, { error: 'Invalid request.' })
  const day = (k: string) => {
    const v = str(fd, k)
    if (v && !DATE.test(v)) back(path, { error: 'Please use real dates.' })
    return v || null
  }
  const feeRaw = str(fd, 'fee_yen').replace(/[,\s円¥]/g, '')
  if (feeRaw && !/^\d{1,6}$/.test(feeRaw)) back(path, { error: 'Please enter the fee as a number of yen, e.g. 7500.' })
  const { error } = await supabase.rpc('admin_save_jlpt_guide', {
    p_id: id,
    p_apply_from: day('apply_from'),
    p_apply_until: day('apply_until'),
    p_fee_yen: feeRaw ? Number(feeRaw) : null,
    p_voucher_from: day('voucher_from'),
    p_results_from: day('results_from'),
    p_note: str(fd, 'guide_note'),
  })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/jlpt/apply')
  back(path, { ok: 'Application guide saved.' })
}

export async function deleteJlptExamAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/jlpt-exams'
  const id = str(fd, 'id')
  if (!UUID.test(id)) back(path, { error: 'Invalid request.' })
  const { error } = await supabase.rpc('admin_delete_jlpt_exam', { p_id: id })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  revalidatePath('/jlpt')
  back(path, { ok: 'Exam date deleted.' })
}

// ---------------------------------------------------------------- phone notifications (0044)

/** Saves the fingerprint of the website secret and the public key (made in the admin's browser). */
export async function savePushKeysAction(secretSha256: string, publicKey: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireAdmin()
  const { error } = await supabase.rpc('admin_set_push_keys', { p_secret_sha256: secretSha256, p_public_key: publicKey })
  if (error) return { ok: false, error: friendlyError(error) }
  revalidatePath('/admin/push')
  return { ok: true }
}

export async function sendPushAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/push'
  const t = getT()
  const title = str(fd, 'title')
  const body = str(fd, 'body')
  const url = str(fd, 'url')
  const to = str(fd, 'to')
  if (!title || title.length > 60 || !body || body.length > 200 || (url && !url.startsWith('/'))) back(path, { error: t('apush.sendErr') })
  const { data, error } = await supabase.rpc('admin_push_send', { p_title: title, p_body: body, p_url: url || null, p_to: to })
  if (error) back(path, { error: friendlyError(error) })
  await drainPush()
  revalidatePath(path)
  back(path, { ok: t('apush.sentOk', { n: Number(data ?? 0) }) })
}

// ---------------------------------------------------------------- coupons (0045)

export async function createCouponAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/coupons'
  const t = getT()
  const code = str(fd, 'code').toUpperCase()
  const credits = int(fd, 'credits')
  const maxUses = int(fd, 'max_uses')
  if (!/^[A-Z0-9]{8}$/.test(code) || !(credits >= 1 && credits <= 100000) || !(maxUses >= 1 && maxUses <= 100000)) {
    back(path, { error: t('acoupon.err') })
  }
  const message = str(fd, 'message')
  if (message.length > 200) back(path, { error: t('acoupon.err') })
  // 0062: a code can show the admin's name and a message to the people who use it
  const { error } = await supabase.rpc('admin_create_coupon', {
    p_code: code, p_credits: credits, p_max_uses: maxUses, p_note: str(fd, 'note'),
    p_show_name: fd.get('show_name') === '1', p_message: message,
  })
  if (error) back(path, { error: error.message.includes('coupon_exists') ? t('acoupon.exists') : friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: t('acoupon.made', { code }) })
}

/** Admin → Send credits (migration 0062): credits straight to people by username, with or without the admin's name. */
export async function sendCreditsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/coupons'
  const t = getT()
  const names = Array.from(new Set(str(fd, 'to').split(/[\s,、，]+/).map((x) => x.replace(/^@/, '').trim().toLowerCase()).filter(Boolean)))
  const credits = int(fd, 'credits')
  const message = str(fd, 'message')
  if (names.length === 0 || names.length > 50 || !(credits >= 1 && credits <= 100000) || message.length > 200) {
    back(path, { error: t('agift.err') })
  }
  const { data, error } = await supabase.rpc('admin_send_credits', {
    p_usernames: names, p_credits: credits, p_message: message, p_show_name: fd.get('show_name') === '1',
  })
  if (error) back(path, { error: friendlyError(error) })
  const r = (data ?? {}) as { sent?: number; missing?: string[] }
  const missing = (r.missing ?? []).filter(Boolean)
  revalidatePath(path)
  const ok = t('agift.sent', { credits: credits.toLocaleString('en'), n: Number(r.sent ?? 0) })
  if (missing.length) back(path, { ...(Number(r.sent ?? 0) > 0 ? { ok } : {}), error: t('agift.missing', { names: missing.join(', ') }) })
  back(path, { ok })
}

export async function setCouponActiveAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const { error } = await supabase.rpc('admin_set_coupon_active', { p_id: int(fd, 'id'), p_active: str(fd, 'active') === '1' })
  if (error) back('/admin/coupons', { error: friendlyError(error) })
  revalidatePath('/admin/coupons')
  back('/admin/coupons', {})
}

// ------------------------------------------------- roles & permissions (0046)

/** Admin → Roles & Permissions: save every role's ticks (admin only in the database). */
export async function saveRolePermissionsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const roles = fd.getAll('role').map(String).filter((r) => /^[a-z][a-z0-9_]{1,29}$/.test(r) && r !== 'admin')
  for (const role of roles) {
    const perms = fd.getAll(`t:${role}`).map(String)
    const { error } = await supabase.rpc('admin_set_role_permissions', { p_role: role, p_perms: perms })
    if (error) back('/admin/permissions', { error: friendlyError(error) })
  }
  revalidatePath('/admin', 'layout')
  back('/admin/permissions', { ok: t('aperm.saved') })
}

/** Student page → Block features: exactly the ticked study features are blocked. */
export async function setUserBlocksAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const id = str(fd, 'id')
  const path = `/admin/students/${id}`
  if (!UUID.test(id)) back('/admin/students', { error: 'Invalid request.' })
  const perms = fd.getAll('perm').map(String).filter((p) => /^use_[a-z0-9]+$/.test(p))
  const { error } = await supabase.rpc('admin_set_user_blocks', { p_user: id, p_perms: perms, p_reason: str(fd, 'reason').slice(0, 200) })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: t('block.saved') })
}

// ---------------------------------------------------------------- Ikouzen (0050)

export async function setIkouzenPasswordAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const pw = str(fd, 'password')
  if (pw.length < 4 || pw.length > 64) back('/admin/ikouzen', { error: t('aikz.pwLen') })
  const { error } = await supabase.rpc('admin_set_ikouzen_password', { p_password: pw })
  if (error) back('/admin/ikouzen', { error: error.message.includes('ikz_password_length') ? t('aikz.pwLen') : friendlyError(error) })
  revalidatePath('/admin/ikouzen')
  back('/admin/ikouzen', { ok: t('aikz.pwSaved') })
}

export async function removeIkouzenMemberAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  if (!UUID.test(id)) back('/admin/ikouzen', { error: getT()('aikz.removed') })
  const { error } = await supabase.rpc('admin_remove_ikouzen_member', { p_user: id })
  if (error) back('/admin/ikouzen', { error: friendlyError(error) })
  revalidatePath('/admin/ikouzen')
  back('/admin/ikouzen', { ok: getT()('aikz.removed') })
}
