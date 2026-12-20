import { TZDate } from '@date-fns/tz'
import { format, isValid, parse } from 'date-fns'
import {
  formatRelativeOslo,
  type RelativeOptions,
  ISO_DATE_FORMAT,
  OSLO_TIME_ZONE,
  relativeDayLabel,
} from '@/shared/lib/dates.ts'

/** Times of day (`HH:mm`) as Oslo wall-clock time, and their UTC instants for the API. */

const TIME_FORMAT = 'HH:mm'

/**
 * The UTC instant (ISO 8601) of an Oslo date and time. A time that does not exist (the hour the
 * clocks go forward) becomes the time an hour later.
 *
 * @example
 * osloToInstant('2026-01-10', '16:00') // '2026-01-10T15:00:00Z' (winter, UTC+1)
 * osloToInstant('2026-07-10', '16:00') // '2026-07-10T14:00:00Z' (summer, UTC+2)
 */
export function osloToInstant(date: string, time: string): string {
  // With a TZDate as reference, `parse` reads the date and time as Oslo time.
  const parsed = parse(
    `${date} ${time}`,
    `${ISO_DATE_FORMAT} ${TIME_FORMAT}`,
    new TZDate(0, OSLO_TIME_ZONE),
  )
  return new Date(parsed.getTime()).toISOString().replace('.000Z', 'Z')
}

/**
 * Whether a string is a time of day written exactly as `HH:mm`, from 00:00 to 23:59.
 *
 * @example
 * isTimeOfDay('16:00') // true
 * isTimeOfDay('24:00') // false (not a time)
 * isTimeOfDay('9:00') // false (must be two digits: '09:00')
 */
export function isTimeOfDay(time: string): boolean {
  const parsed = parse(time, TIME_FORMAT, new Date(0))
  // `parse` also accepts "9:00"; formatting it back keeps only the exact `HH:mm`.
  return isValid(parsed) && format(parsed, TIME_FORMAT) === time
}

/**
 * Whether the time of day `time` is earlier than `other` (both `HH:mm`).
 *
 * @example
 * isTimeBefore('01:59', '02:00') // true
 * isTimeBefore('02:00', '02:00') // false
 */
export function isTimeBefore(time: string, other: string): boolean {
  const reference = new Date(0)
  return (
    parse(time, TIME_FORMAT, reference).getTime() < parse(other, TIME_FORMAT, reference).getTime()
  )
}

/**
 * The Oslo date and time of day of a UTC instant. Seconds are dropped, so
 * `osloToInstant(...)` of the result need not give the same instant back (seconds, and the hour
 * the clocks go back, which has two instants for one wall-clock time): keep the original instant
 * when nothing was edited.
 *
 * @example
 * instantToOslo('2026-01-10T15:00:00Z') // { date: '2026-01-10', time: '16:00' } (winter, UTC+1)
 * instantToOslo('2026-03-28T23:30:00Z') // { date: '2026-03-29', time: '00:30' } (next day in Oslo)
 */
export function instantToOslo(instant: string): { date: string; time: string } {
  const oslo = new TZDate(new Date(instant), OSLO_TIME_ZONE)
  return { date: format(oslo, ISO_DATE_FORMAT), time: format(oslo, TIME_FORMAT) }
}

/**
 * A period between two UTC instants, in Oslo time, with the day written once when it starts and
 * ends on the same day, as `formatInstant` writes a day ("I dag", "I går", "I morgen", otherwise
 * `formatDate`): "fre 4. des. 09:20–09:53". Across midnight each end has its own day; the second
 * one follows the dash, so its day word has no capital: "I går 23:50 – i dag 00:10".
 *
 * @example
 * formatInstantRange('2026-12-04T08:20:00Z', '2026-12-04T08:53:00Z', '2026-12-11')
 * // 'fre 4. des. 09:20–09:53'
 * formatInstantRange('2026-12-04T08:20:00Z', '2026-12-04T08:53:00Z', '2026-12-04')
 * // 'I dag 09:20–09:53'
 * formatInstantRange('2026-12-04T22:50:00Z', '2026-12-04T23:10:00Z', '2026-12-11')
 * // 'fre 4. des. 23:50 – lør 5. des. 00:10'
 * formatInstantRange('2026-12-10T22:50:00Z', '2026-12-10T23:10:00Z', '2026-12-11')
 * // 'I går 23:50 – i dag 00:10'
 */
export function formatInstantRange(start: string, end: string, today: string): string {
  const from = instantToOslo(start)
  const to = instantToOslo(end)
  const fromDay = relativeDayLabel(from.date, today)
  if (from.date === to.date) return `${fromDay} ${from.time}–${to.time}`
  const toDay = relativeDayLabel(to.date, today, { inSentence: true })
  return `${fromDay} ${from.time} – ${toDay} ${to.time}`
}

/**
 * A UTC instant as an Oslo day and time of day: "I går", "I dag" or "I morgen" for those days,
 * otherwise the date as `formatDate` writes it, then `HH:mm`. This is how the app writes a date
 * with a time. The day words start with a capital unless the text continues a sentence
 * (`inSentence`): "Opprettet av Kari i dag 11:15".
 *
 * @example
 * formatInstant('2026-12-20T08:32:00Z', '2026-12-20') // 'I dag 09:32'
 * formatInstant('2026-12-19T08:32:00Z', '2026-12-20') // 'I går 09:32'
 * formatInstant('2026-12-21T08:32:00Z', '2026-12-20') // 'I morgen 09:32'
 * formatInstant('2026-12-04T08:32:00Z', '2026-12-20') // 'fre 4. des. 09:32'
 * formatInstant('2026-12-20T08:32:00Z', '2026-12-20', { inSentence: true }) // 'i dag 09:32'
 */
export function formatInstant(
  instant: string,
  today: string,
  options: Pick<RelativeOptions, 'inSentence'> = {},
): string {
  return formatRelativeOslo(new Date(instant), today, { ...options, withTime: true })
}
