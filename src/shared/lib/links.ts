/**
 * A piece of text: plain, or a link the text holds. A link keeps its `text` (what was written)
 * next to its `href` so that joining the `text` of every part gives the original text back.
 */
export type TextPart = { type: 'text'; text: string } | { type: 'link'; text: string; href: string }

// What may stand before or after a link in a sentence without being part of it.
const LEADING_PUNCTUATION = '(«"\''
const TRAILING_PUNCTUATION = '.,;:!?)]»"\''

// The parsed URL of a word that is written as `https://...` and is valid, otherwise undefined.
// `URL` alone is lenient (`https:example.com` and `https:\\x.no` parse), so the written start is
// checked too.
function parseHttpsUrl(candidate: string): URL | undefined {
  if (candidate.slice(0, 8).toLowerCase() !== 'https://') return undefined
  const url = URL.parse(candidate)
  if (!url || url.protocol !== 'https:') return undefined
  // A login in the URL (https://name@host) would hide the real host behind the written text.
  if (url.username !== '' || url.password !== '') return undefined
  return url
}

/**
 * Splits text into plain text and `https:` links, so a text from a server can show a tappable
 * link without being trusted as HTML. A link is a whitespace-separated word written as a valid
 * `https://` URL (`http:`, `javascript:` and malformed words stay plain text, and so does a URL
 * with a user name or password). Punctuation right before (`(` `«` `"` `'`) or after (`.` `,` `;`
 * `:` `!` `?` `)` `]` `»` `"` `'`) the link belongs to the sentence, not to the link (so a URL that
 * really ends in `?` or `)` loses it). The `href` is the parsed URL; joining the `text` of every
 * part gives the original text back.
 *
 * @example
 * splitLinks('Godkjenn her https://example.com/x. Takk')
 * // [
 * //   { type: 'text', text: 'Godkjenn her ' },
 * //   { type: 'link', text: 'https://example.com/x', href: 'https://example.com/x' },
 * //   { type: 'text', text: '. Takk' },
 * // ]
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  const addText = (value: string) => {
    if (!value) return
    const last = parts.at(-1)
    if (last?.type === 'text') last.text += value
    else parts.push({ type: 'text', text: value })
  }

  let index = 0
  while (index < text.length) {
    const isSpace = text[index].trim() === ''
    let end = index
    while (end < text.length && (text[end].trim() === '') === isSpace) end++
    const word = text.slice(index, end)
    index = end

    if (isSpace) {
      addText(word)
      continue
    }
    let coreStart = 0
    while (coreStart < word.length && LEADING_PUNCTUATION.includes(word[coreStart])) coreStart++
    let coreEnd = word.length
    while (coreEnd > coreStart && TRAILING_PUNCTUATION.includes(word[coreEnd - 1])) coreEnd--
    const core = word.slice(coreStart, coreEnd)
    const url = parseHttpsUrl(core)
    if (url) {
      addText(word.slice(0, coreStart))
      parts.push({ type: 'link', text: core, href: url.href })
      addText(word.slice(coreEnd))
    } else {
      addText(word)
    }
  }
  return parts
}
