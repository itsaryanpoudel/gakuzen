'use client'

import type { ButtonHTMLAttributes } from 'react'
import { SubmitButton } from '@/components/ui/submit-button'

/** A submit button that asks "Are you sure?" first (used for delete). */
export function ConfirmSubmit({
  message,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <SubmitButton
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault()
        else onClick?.(e)
      }}
    />
  )
}
