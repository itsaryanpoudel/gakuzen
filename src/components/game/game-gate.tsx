'use client'

import Link from 'next/link'
import { useFormState } from 'react-dom'
import { SubmitButton } from '@/components/ui/submit-button'
import { enterGameAction, type GameGateState } from '@/app/game/actions'

export interface GameGateLabels {
  title: string
  help: string
  placeholder: string
  enter: string
  wrong: string
  back: string
}

/** Game World is in testing: a password box before the game loads. */
export function GameGate({ labels }: { labels: GameGateLabels }) {
  const [state, action] = useFormState<GameGateState, FormData>(enterGameAction, null)
  return (
    <div className="flex min-h-[calc(100dvh-12rem)] items-center justify-center bg-[#8fd3ff] p-4" data-testid="game-gate">
      <form action={action} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 text-center shadow-lg ring-1 ring-sand">
        <div className="text-5xl">🔒</div>
        <h1 className="font-heading text-xl font-bold">{labels.title}</h1>
        <p className="text-sm text-ink/70">{labels.help}</p>
        <input
          name="password"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          required
          autoFocus
          placeholder={labels.placeholder}
          className="input w-full text-center text-lg tracking-widest"
          data-testid="game-gate-input"
        />
        {state?.wrong && (
          <p className="text-sm font-bold text-red-600" role="alert" data-testid="game-gate-wrong">
            {labels.wrong}
          </p>
        )}
        <SubmitButton className="block w-full justify-center rounded-full bg-indigo px-5 py-3 font-bold text-white" data-testid="game-gate-enter">
          {labels.enter}
        </SubmitButton>
        <Link href="/dashboard" className="block text-sm text-ink/60 underline">
          {labels.back}
        </Link>
      </form>
    </div>
  )
}
