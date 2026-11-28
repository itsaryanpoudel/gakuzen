'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Logo } from './logo'

export function SiteHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-sand/60 bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <Link href="/about" className="text-sm text-ink/70 hover:text-ink">
            About
          </Link>
          <Link href="/login" className="text-sm text-ink/70 hover:text-ink">
            Already a member? Login here
          </Link>
          <Link
            href="/register"
            className="rounded-sm bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo/90"
          >
            Create Free Account
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center md:hidden"
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          <span className="sr-only">Menu</span>
          <div className="space-y-1.5">
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
          </div>
        </button>
      </div>

      {open && (
        <div className="space-y-1 border-t border-sand/60 px-5 py-4 md:hidden">
          <Link href="/about" className="block py-2 text-sm text-ink/70">
            About
          </Link>
          <Link href="/login" className="block py-2 text-sm text-ink/70">
            Already a member? Login here
          </Link>
          <Link
            href="/register"
            className="mt-2 block rounded-sm bg-indigo px-4 py-2 text-center text-sm font-medium text-paper"
          >
            Create Free Account
          </Link>
        </div>
      )}
    </header>
  )
}
