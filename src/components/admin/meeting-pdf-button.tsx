'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { markMeetingExportedAction, meetingTranscriptAction } from '@/app/admin/meetings/actions'
import { buildMeetingPdf, meetingPdfName, saveFile } from '@/lib/meeting-pdf'
import type { RoleOption } from '@/lib/popups'

/**
 * "Download PDF": the whole chat as a PDF, made on this device. For a closed
 * room this also unlocks "Erase from server".
 */
export function MeetingPdfButton({
  roomId,
  closed,
  roles,
  primary = true,
}: {
  roomId: string
  closed: boolean
  roles: RoleOption[]
  primary?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    setStatus('Making the PDF… (the first time can take a few seconds: it loads the fonts for Japanese and Nepali)')
    try {
      const res = await meetingTranscriptAction(roomId)
      if (!res.data) throw new Error(res.error ?? 'Could not load the chat.')
      const roleName = (k: string) => roles.find((r) => r.key === k)?.name ?? k
      const blob = await buildMeetingPdf(res.data, roleName)
      saveFile(blob, meetingPdfName(res.data.room.title))
      if (closed) {
        const marked = await markMeetingExportedAction(roomId)
        if (!marked.ok) throw new Error(marked.error ?? 'Could not save that the PDF was downloaded.')
        setStatus(`PDF downloaded (${res.data.messages.length} messages). Check it opens, then you can erase the room from the server.`)
        router.refresh()
      } else {
        setStatus(`PDF downloaded (${res.data.messages.length} messages so far). The room stays open.`)
      }
    } catch (e) {
      setStatus(null)
      setError(e instanceof Error ? e.message : 'Something went wrong while making the PDF.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className={
          primary
            ? 'rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo/90 disabled:opacity-60'
            : 'rounded-lg px-3 py-1.5 text-sm text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5 disabled:opacity-60'
        }
        data-testid="meeting-pdf"
      >
        {busy ? 'Making the PDF…' : '📄 Download PDF'}
      </button>
      {status && (
        <p className="mt-2 text-sm text-ink/70" role="status" data-testid="meeting-pdf-status">
          {status}
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-incorrect" role="alert" data-testid="meeting-pdf-error">
          {error}
        </p>
      )}
    </div>
  )
}
