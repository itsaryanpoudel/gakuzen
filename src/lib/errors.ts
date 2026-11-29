// Turns error codes raised by the database functions into plain English.
const MESSAGES: Record<string, string> = {
  not_authenticated: 'Please log in again.',
  account_suspended: 'This account has been suspended. Please contact the administrator.',
  profile_missing: 'Your account profile is missing. Please contact the administrator.',
  admin_only: 'Only administrators can do that.',
  no_questions_available: 'There are no questions for this level and category yet.',
  notebook_empty: 'Your Study Notebook has no questions to practice yet.',
  quiz_not_found: 'That quiz could not be found.',
  quiz_not_active: 'This quiz has already finished.',
  not_current_question: 'That question is not the current one. Reload the page to continue.',
  invalid_choice: 'Please choose one of the answers.',
  reason_required: 'Please enter a reason.',
  confirmation_mismatch: 'The username you typed does not match.',
  cannot_delete_self: 'You cannot delete your own account here.',
  cannot_delete_admin: 'Administrator accounts cannot be deleted here. Remove the admin role first.',
  cannot_change_own_status: 'You cannot suspend your own account.',
  invalid_amount: 'Please enter a whole number greater than 0.',
  skip_lighter_than_wrong: 'The skip penalty must be smaller than the wrong-answer penalty.',
  duplicate_ids_in_import: 'The import contains the same question ID more than once.',
  id_used_in_other_section: 'A question ID in the import is already used by another section.',
}

export function friendlyError(error: { message?: string } | null | undefined): string {
  const raw = error?.message ?? 'Unknown error'
  for (const [code, text] of Object.entries(MESSAGES)) {
    if (raw.includes(code)) return text
  }
  if (raw.includes('growth_levels:')) return raw.replace(/^.*growth_levels:\s*/, '')
  if (raw.includes('Could not find the function') || raw.includes('does not exist')) {
    return 'The database is not set up yet. Run the SQL files in supabase/migrations (see docs/DEPLOYMENT_GUIDE.md).'
  }
  return raw
}
