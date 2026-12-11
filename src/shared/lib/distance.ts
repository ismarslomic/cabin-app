// `useGrouping: 'always'` groups four-digit numbers too; the nb-NO default ('min2') starts at
// five digits. The group separator is a no-break space (U+00A0), the decimal separator a comma.
const wholeKm = new Intl.NumberFormat('nb-NO', {
  useGrouping: 'always',
  maximumFractionDigits: 0,
})
const oneDecimal = new Intl.NumberFormat('nb-NO', {
  useGrouping: 'always',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const kmPerHour = new Intl.NumberFormat('nb-NO', {
  style: 'unit',
  unit: 'kilometer-per-hour',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/**
 * `1240` → "1 240" (no-break space), `null` and negative values → "0".
 *
 * @example
 * formatKm(1240.4) // '1 240'
 * formatKm(null) // '0'
 */
export function formatKm(km: number | null | undefined): string {
  return wholeKm.format(Math.max(0, km ?? 0))
}

/**
 * One decimal with a decimal comma, thousands grouped like `formatKm`: `427.83` → "427,8".
 * `null` and negative values → "0,0". Without unit.
 *
 * @example
 * formatKmDecimal(427.83) // '427,8'
 * formatKmDecimal(1240.46) // '1 240,5'
 * formatKmDecimal(null) // '0,0'
 */
export function formatKmDecimal(km: number | null | undefined): string {
  return oneDecimal.format(Math.max(0, km ?? 0))
}

/**
 * Speed with one decimal and unit: `54.46` → "54,5 km/t".
 *
 * @example
 * formatSpeedKmh(54.46) // '54,5 km/t'
 */
export function formatSpeedKmh(kmh: number | null | undefined): string {
  return kmPerHour.format(Math.max(0, kmh ?? 0))
}
