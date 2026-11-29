import { flagUrl } from '@/lib/countries'

/** A country's flag picture (works on every device, unlike flag emoji). */
export function Flag({
  code,
  title,
  className = 'h-4 w-[1.375rem]',
  lazy = false,
}: {
  code: string
  title?: string
  className?: string
  lazy?: boolean
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={flagUrl(code)}
      alt={title ?? ''}
      title={title}
      width={22}
      height={16}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      className={`inline-block shrink-0 ${
        // Nepal's flag isn't a rectangle: show its real shape, without a frame.
        code === 'NP' ? 'object-contain object-left' : 'rounded-[3px] object-cover shadow-sm ring-1 ring-black/10'
      } ${code === 'NP' ? className.replace(/\bring-\S+|\brounded-\S+/g, '').replace(/(^|\s)(sm:)?w-\S+/g, ' ') + ' w-auto' : className}`}
    />
  )
}
