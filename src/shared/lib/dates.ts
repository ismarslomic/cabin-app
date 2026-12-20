import { TZDate } from '@date-fns/tz'
import {
  addDays as addDaysTo,
  addMonths as addMonthsTo,
  addYears as addYearsTo,
  differenceInCalendarDays,
  format,
  formatRelative,
  getISODay,
  getYear,
  isSameMonth as isSameMonthAs,
  isSameYear,
  isWithinInterval,
  parseISO,
  startOfMonth,
} from 'date-fns'
import { nb } from 'date-fns/locale/nb'

/**
 * Plain calendar dates (`yyyy-MM-dd`) and how the app writes them, on top of date-fns. The whole
 * app talks about Oslo time; the API reports dates as strings and wants UTC instants. Never write
 * date arithmetic, DST or time zone code by hand: use these helpers or date-fns.
 */

export const OSLO_TIME_ZONE = 'Europe/Oslo'
export const ISO_DATE_FORMAT = 'yyyy-MM-dd'

/**
 * A `Date` from a date picker (local midnight) as `yyyy-MM-dd`.
 *
 * @example
 * toIsoDate(new Date(2026, 0, 5)) // '2026-01-05'
 */
export function toIsoDate(date: Date): string {
  return format(date, ISO_DATE_FORMAT)
}

/**
 * The `Date` (local midnight) for a `yyyy-MM-dd`, for date pickers.
 *
 * @example
 * fromIsoDate('2026-01-05') // new Date(2026, 0, 5)
 */
export function fromIsoDate(iso: string): Date {
  return parseISO(iso)
}

/**
 * Adds days (negative subtracts), across month and year borders.
 *
 * @example
 * addDays('2026-12-30', 3) // '2027-01-02'
 * addDays('2026-03-01', -1) // '2026-02-28'
 */
export function addDays(iso: string, days: number): string {
  return toIsoDate(addDaysTo(parseISO(iso), days))
}

/**
 * Adds years; 29 February in a year without one becomes 28 February.
 *
 * @example
 * addYears('2026-11-23', 2) // '2028-11-23'
 * addYears('2028-02-29', 2) // '2030-02-28'
 */
export function addYears(iso: string, years: number): string {
  return toIsoDate(addYearsTo(parseISO(iso), years))
}

/**
 * ISO weekday: 1 is Monday, 7 is Sunday.
 *
 * @example
 * isoWeekday('2026-11-23') // 1 (Monday)
 * isoWeekday('2026-11-29') // 7 (Sunday)
 */
export function isoWeekday(iso: string): number {
  return getISODay(parseISO(iso))
}

/**
 * Nights between two dates (end minus start).
 *
 * @example
 * nightsBetween('2026-11-27', '2026-11-29') // 2
 */
export function nightsBetween(start: string, end: string): number {
  return differenceInCalendarDays(parseISO(end), parseISO(start))
}

/**
 * "1 natt", "2 netter".
 *
 * @example
 * nightsLabel(1) // '1 natt'
 * nightsLabel(2) // '2 netter'
 */
export function nightsLabel(nights: number): string {
  return nights === 1 ? '1 natt' : `${nights} netter`
}

/**
 * Whether a date is between two dates, both ends included.
 *
 * @example
 * isDateWithin('2026-12-05', '2026-12-04', '2026-12-06') // true
 * isDateWithin('2026-12-06', '2026-12-04', '2026-12-06') // true (the last day counts)
 * isDateWithin('2026-12-07', '2026-12-04', '2026-12-06') // false
 */
export function isDateWithin(date: string, start: string, end: string): boolean {
  return isWithinInterval(parseISO(date), { start: parseISO(start), end: parseISO(end) })
}

/**
 * Today's date in Oslo, which can differ from the UTC date late in the evening.
 *
 * @example
 * todayInOslo(new Date('2026-11-22T23:30:00Z')) // '2026-11-23'
 */
export function todayInOslo(now: Date = new Date()): string {
  return format(new TZDate(now, OSLO_TIME_ZONE), ISO_DATE_FORMAT)
}

/**
 * The current year in Oslo, which differs from the UTC year in the first hours of a new year.
 *
 * @example
 * currentYearInOslo(new Date('2026-12-31T23:30:00Z')) // 2027
 */
export function currentYearInOslo(now: Date = new Date()): number {
  return getYear(parseISO(todayInOslo(now)))
}

/**
 * A date in Norwegian: weekday, day and month. The year is added when it is not the year of
 * `today` (a parameter, so callers and tests control the clock).
 *
 * @example
 * formatDate('2026-11-27', '2026-11-23') // 'fre 27. nov.'
 * formatDate('2027-01-02', '2026-11-23') // 'lør 2. jan. 2027'
 */
export function formatDate(iso: string, today: string): string {
  const date = parseISO(iso)
  const pattern = isSameYear(date, parseISO(today)) ? 'EEE d. MMM' : 'EEE d. MMM yyyy'
  return format(date, pattern, { locale: nb })
}

// date-fns knows yesterday, today and tomorrow (`formatRelative`) but writes them in its own style
// ("i går kl. 09:32", weekday names within a week, "04.12.2026" beyond). This locale keeps the
// day words and writes every other day the way `formatDate` does, so only the three words differ.
// `suffix` is what follows the day (a date-fns pattern, such as " HH:mm"). The words start with a
// capital only when they start the text; in a sentence ("Opprettet av Kari i dag 11:15") they do not.
function relativeLocale(suffix: string, inSentence: boolean) {
  const word = (text: string) => (inSentence ? text.toLowerCase() : text)
  return {
    ...nb,
    formatRelative: (token: string, date: Date, baseDate: Date) => {
      if (token === 'yesterday') return `'${word('I går')}'${suffix}`
      if (token === 'today') return `'${word('I dag')}'${suffix}`
      if (token === 'tomorrow') return `'${word('I morgen')}'${suffix}`
      return `${isSameYear(date, baseDate) ? 'EEE d. MMM' : 'EEE d. MMM yyyy'}${suffix}`
    },
  }
}

/** How a relative day is written: with the time of day, and as the first word or inside a text. */
export interface RelativeOptions {
  /** Follow the day with the time of day (`HH:mm`, Oslo time). */
  withTime?: boolean
  /** The day is not the first word of the text, so "I dag" is written "i dag". */
  inSentence?: boolean
}

/**
 * A moment as "I går", "I dag" or "I morgen" (Oslo days) when it falls on one of them, otherwise
 * as `formatDate` writes the date, followed by the time of day (`HH:mm`, Oslo time) with
 * `withTime`. The words start with a capital unless `inSentence` is set. It is `formatRelative`
 * of date-fns with the app's wording; callers normally use `relativeDayLabel` or `formatInstant`
 * (`times.ts`). `today` is a parameter, so callers and tests control the clock.
 *
 * @example
 * formatRelativeOslo(new Date('2026-12-21T08:32:00Z'), '2026-12-20', { withTime: true })
 * // 'I morgen 09:32'
 */
export function formatRelativeOslo(
  moment: Date,
  today: string,
  { withTime = false, inSentence = false }: RelativeOptions = {},
): string {
  const base = new TZDate(`${today}T12:00:00`, OSLO_TIME_ZONE)
  const oslo = new TZDate(moment, OSLO_TIME_ZONE)
  const locale = relativeLocale(withTime ? ' HH:mm' : '', inSentence)
  return formatRelative(oslo, base, { locale })
}

/**
 * A date as "I går", "I dag" or "I morgen" when it is one of those days, otherwise as
 * `formatDate` writes it. The words start with a capital unless `inSentence` is set.
 *
 * @example
 * relativeDayLabel('2026-11-23', '2026-11-23') // 'I dag'
 * relativeDayLabel('2026-11-23', '2026-11-23', { inSentence: true }) // 'i dag'
 * relativeDayLabel('2026-11-22', '2026-11-23') // 'I går'
 * relativeDayLabel('2026-11-24', '2026-11-23') // 'I morgen'
 * relativeDayLabel('2026-11-20', '2026-11-23') // 'fre 20. nov.'
 */
export function relativeDayLabel(
  iso: string,
  today: string,
  options: Pick<RelativeOptions, 'inSentence'> = {},
): string {
  return formatRelativeOslo(new TZDate(`${iso}T12:00:00`, OSLO_TIME_ZONE), today, options)
}

/**
 * Two dates as a range. When both are in the same year, the year is written once, after the end
 * date, to keep the text short (and only when it is not the year of `today`).
 *
 * @example
 * formatDateRange('2026-10-31', '2026-11-02', '2026-10-31') // 'lør 31. okt. – man 2. nov.'
 * formatDateRange('2025-12-05', '2025-12-07', '2026-12-06') // 'fre 5. des. – søn 7. des. 2025'
 * formatDateRange('2026-12-30', '2027-01-02', '2026-10-31') // 'ons 30. des. – lør 2. jan. 2027'
 */
export function formatDateRange(start: string, end: string, today: string): string {
  const startText = isSameYear(parseISO(start), parseISO(end))
    ? format(parseISO(start), 'EEE d. MMM', { locale: nb })
    : formatDate(start, today)
  return `${startText} – ${formatDate(end, today)}`
}

/**
 * The window of the month a date is in: its first day and the first day of the next month, so
 * `to` is exclusive (the way the reservations API reads `from` and `to`).
 *
 * @example
 * monthWindow('2026-12-15') // { from: '2026-12-01', to: '2027-01-01' }
 */
export function monthWindow(iso: string): { from: string; to: string } {
  const first = startOfMonth(parseISO(iso))
  return { from: toIsoDate(first), to: toIsoDate(addMonthsTo(first, 1)) }
}

/**
 * The Norwegian name of the month a date is in, in lower case.
 *
 * @example
 * monthName('2026-12-15') // 'desember'
 */
export function monthName(iso: string): string {
  return format(parseISO(iso), 'LLLL', { locale: nb })
}

/**
 * The month and year a date is in, in Norwegian and lower case. The year is always written
 * (unlike `formatDate`), because it is used as a heading over a long history.
 *
 * @example
 * formatMonthYear('2026-11-15') // 'november 2026'
 * formatMonthYear('2027-01-01') // 'januar 2027'
 */
export function formatMonthYear(iso: string): string {
  return format(parseISO(iso), 'LLLL yyyy', { locale: nb })
}

/**
 * Whether two dates are in the same month of the same year.
 *
 * @example
 * isSameMonth('2026-12-01', '2026-12-31') // true
 * isSameMonth('2026-12-15', '2027-12-15') // false (another year)
 */
export function isSameMonth(a: string, b: string): boolean {
  return isSameMonthAs(parseISO(a), parseISO(b))
}
