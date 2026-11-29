'use client'

import { useEffect, useState } from 'react'

/** Optional image (JPG/PNG/WebP, 2 MB) with a preview and "remove" option. */
export function ImageField({ currentUrl }: { currentUrl: string | null }) {
  const [preview, setPreview] = useState<string | null>(null)
  const [remove, setRemove] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const shown = preview ?? (remove ? null : currentUrl)
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-ink/80">Image (optional)</span>
      {shown && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="" className="mb-2 max-h-48 w-full max-w-sm rounded-xl object-cover ring-1 ring-sand" />
      )}
      <input
        type="file"
        name="image"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0]
          setProblem('')
          if (preview) URL.revokeObjectURL(preview)
          setPreview(null)
          if (!f) return
          if (f.size > 2 * 1024 * 1024) {
            setProblem('This image is larger than 2 MB. Please choose a smaller one.')
            e.target.value = ''
            return
          }
          setPreview(URL.createObjectURL(f))
        }}
        className="block w-full text-sm text-ink/70 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo/10 file:px-3 file:py-1.5 file:text-sm file:text-indigo"
      />
      <p className="mt-1 text-xs text-ink/50">JPG, PNG or WebP, up to 2 MB.</p>
      {problem && <p className="mt-1 text-xs text-incorrect">{problem}</p>}
      {currentUrl && !preview && (
        <label className="mt-2 flex items-center gap-2 text-sm text-ink/70">
          <input
            type="checkbox"
            name="remove_image"
            checked={remove}
            onChange={(e) => setRemove(e.target.checked)}
            className="h-4 w-4 accent-incorrect"
          />
          Remove the current image
        </label>
      )}
    </div>
  )
}
