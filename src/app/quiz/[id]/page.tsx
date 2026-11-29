import { notFound, redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { QuizRunner } from '@/components/quiz/quiz-runner'

export const dynamic = 'force-dynamic'

export default async function QuizPage({ params }: { params: { id: string } }) {
  const { supabase } = await requireStudent()
  const { data: session } = await supabase
    .from('quiz_sessions')
    .select('id, status')
    .eq('id', params.id)
    .maybeSingle()

  if (!session) notFound()
  if (session.status !== 'in_progress') redirect(`/history/${session.id}`)

  return <QuizRunner sessionId={session.id} lang={getLang()} />
}
