'use client'
/// <reference types="react-dom/canary" />

import { useFormStatus } from 'react-dom'
import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from './spinner'

/**
 * Submit button for server-action forms. As soon as it's clicked it shows
 * a spinner and is disabled until the server answers, so it's always clear
 * the click registered (and it can't be submitted twice).
 *
 * In a form with several buttons that share a `name` (e.g. the language
 * switcher), only the clicked button shows the spinner.
 */
export function SubmitButton({
  children,
  className = '',
  disabled,
  name,
  value,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending, data } = useFormStatus()
  const mine = !name || value === undefined || !data ? pending : pending && data.get(name) === String(value)
  // Keep full-width ("block") buttons full width; otherwise lay out inline.
  const layout = /(^|\s)block(\s|$)/.test(className)
    ? className.replace(/(^|\s)block(?=\s|$)/, '$1flex')
    : `${className} inline-flex`
  return (
    <button
      {...props}
      type="submit"
      name={name}
      value={value}
      disabled={pending || disabled}
      aria-busy={mine || undefined}
      className={`${layout} items-center justify-center gap-2 disabled:cursor-wait`}
    >
      {mine && <Spinner className="h-3.5 w-3.5 shrink-0" />}
      {children}
    </button>
  )
}
