/**
 * Whether a text looks like an email address: something, an `@`, a domain with a dot, and no
 * spaces. A simple check for a form; the API has the last word.
 *
 * @example
 * isEmail('ola@example.com') // true
 * isEmail('ola@') // false
 */
export function isEmail(value: string): boolean {
  const text = value.trim()
  const at = text.indexOf('@')
  if (at < 1 || at !== text.lastIndexOf('@') || /\s/u.test(text)) return false
  const domain = text.slice(at + 1)
  const dot = domain.lastIndexOf('.')
  return dot > 0 && dot < domain.length - 1
}
