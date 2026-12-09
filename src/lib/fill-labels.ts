/** Texts handed from a server page to a client component, already translated: { 'asp.title': '…', … }. */
export type AdminLabels = Record<string, string>

/** Fill {placeholders} in a label (safe to use in client components). */
export function fill(text: string | undefined, values: Record<string, string | number> = {}): string {
  return (text ?? '').replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m))
}
