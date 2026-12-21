import { getT } from './i18n-server'
import type { DictKey } from './i18n'

// Error codes raised by the database functions that have a translated
// message (key `err.<code>` in src/lib/i18n/*.ts).
const CODES = [
  'not_authenticated', 'account_suspended', 'profile_missing', 'admin_only', 'teacher_only',
  'no_questions_available', 'notebook_empty', 'quiz_not_found', 'quiz_not_active',
  'not_current_question', 'invalid_choice', 'reason_required', 'confirmation_mismatch',
  'cannot_delete_self', 'cannot_delete_admin', 'cannot_change_own_status', 'invalid_amount',
  'skip_lighter_than_wrong', 'duplicate_ids_in_import', 'id_used_in_other_section',
  'class_not_found', 'invalid_class_name', 'student_not_found',
  'teacher_audience', 'choose_audience', 'invalid_title', 'invalid_dates', 'event_not_found',
  'confirmation_not_needed', 'no_reward', 'invalid_country', 'exam_date_exists', 'invalid_exam', 'invalid_goal', 'bio_too_long',
  'preview_mode', 'popup_message_required', 'popup_invalid_link', 'popup_invalid_role', 'popup_not_found',
  'user_not_found', 'cannot_add_self', 'not_accepting_requests', 'friend_request_limit', 'friend_limit',
  'request_not_found', 'friend_not_found', 'invalid_request',
  'meeting_not_found', 'meeting_closed', 'meeting_full', 'meeting_slow_down', 'message_too_long', 'message_not_found',
  'feature_blocked', 'not_allowed_on_staff', 'cannot_change_admin',
  'meeting_needs_people', 'meeting_invalid_role', 'meeting_pdf_first', 'meeting_not_closed', 'meeting_room_limit',
  'meeting_description_too_long', 'meeting_too_many_people',
  'fishing_not_found', 'fishing_finished', 'fishing_too_early', 'fishing_locked', 'fishing_no_access', 'fishing_not_enough_credits',
  'aquarium_fish_not_found', 'aquarium_already_added', 'aquarium_not_enough_credits', 'aquarium_fish_dead', 'aquarium_fish_full', 'aquarium_sell_limit', 'species_sold_already',
  'daily_goals_not_done', 'daily_goals_claimed',
  'decor_not_found', 'decor_owned', 'decor_not_owned',
  'fishing_pass_wait',
  'battle_not_friend', 'battle_friend_no_access', 'battle_friend_offline', 'battle_friend_busy', 'battle_busy',
  'battle_not_found', 'battle_expired', 'battle_friend_cannot',
  'fishing_closed', 'fishing_no_days', 'fishing_bad_hours', 'species_gone', 'species_not_caught', 'species_fed_today', 'species_full_grown', 'round_not_found', 'species_name_taken', 'species_not_found', 'event_has_catches', 'invalid_items',
  'contact_invalid_name', 'contact_invalid_email', 'contact_message_length', 'contact_too_many',
  'invalid_role',
  'invalid_fee', 'invalid_guide_dates',
  'daily_bad_part', 'daily_no_quiz', 'daily_bad_score', 'daily_lesson_first', 'daily_bad_status', 'daily_item_required', 'daily_bad_item', 'daily_bad_settings',
  'zero_closed', 'zero_locked', 'zero_bad_lesson', 'zero_bad_score', 'zero_bad_credits', 'bad_start_path',
] as const

/** Turns a database error into a plain message in the visitor's language. */
export function friendlyError(error: { message?: string } | null | undefined): string {
  const t = getT()
  const raw = error?.message ?? ''
  for (const code of CODES) {
    if (raw.includes(code)) return t(`err.${code}` as DictKey)
  }
  if (raw.includes('growth_levels:')) return raw.replace(/^.*growth_levels:\s*/, '')
  if (raw.includes('Could not find the function') || raw.includes('does not exist') || raw.includes('permission denied for table')) {
    return t('err.not_set_up')
  }
  return raw || t('err.generic')
}
