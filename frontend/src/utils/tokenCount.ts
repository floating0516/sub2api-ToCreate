const compact = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2
})
const exact = new Intl.NumberFormat('en-US')

/** Use the same K/M/B/T scale in both locales, including on narrow chart axes. */
export function formatTokenCount(value: number | null | undefined, mode: 'compact' | 'exact' = 'compact'): string {
  if (value == null || !Number.isFinite(value)) return '--'
  return `${(mode === 'exact' ? exact : compact).format(value)} Token`
}
