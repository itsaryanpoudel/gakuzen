/** Small daily bar chart for the reports page. */
export function BarChart({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="text-xs text-ink/50">Total: {total}</p>
      </div>
      <div className="mt-4 flex h-28 items-end gap-[2px]" role="img" aria-label={`${title} per day`}>
        {data.map((d) => (
          <div key={d.label} className="group relative flex h-full flex-1 items-end">
            <div className="w-full rounded-t-sm bg-indigo/70 group-hover:bg-indigo" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-1.5 py-0.5 text-[10px] text-paper group-hover:block">
              {d.label}: {d.value}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-ink/40">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  )
}
