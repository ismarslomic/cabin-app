// Unit styles give the Norwegian abbreviations ("7 t", "34 min"). `Intl.DurationFormat` and
// `Intl.ListFormat` put a comma between the parts, and `date-fns` writes the long words, so the
// parts are formatted here and joined with a space.
const hours = new Intl.NumberFormat('nb-NO', { style: 'unit', unit: 'hour', unitDisplay: 'short' })
const minutes = new Intl.NumberFormat('nb-NO', {
  style: 'unit',
  unit: 'minute',
  unitDisplay: 'short',
})

/**
 * Minutes as "7 t 34 min", "1 t" or "45 min". Rounds to whole minutes; `null`, `0` and negative
 * values give "0 min".
 *
 * @example
 * formatDuration(454) // '7 t 34 min'
 * formatDuration(60) // '1 t'
 * formatDuration(45) // '45 min'
 * formatDuration(0) // '0 min'
 */
export function formatDuration(totalMinutes: number | null | undefined): string {
  const total = Math.max(0, Math.round(totalMinutes ?? 0))
  const wholeHours = Math.floor(total / 60)
  const rest = total % 60
  if (wholeHours === 0) return minutes.format(rest)
  return rest === 0
    ? hours.format(wholeHours)
    : `${hours.format(wholeHours)} ${minutes.format(rest)}`
}
