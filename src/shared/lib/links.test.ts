import { describe, expect, it } from 'vitest'
import { splitLinks } from '@/shared/lib/links.ts'

const join = (text: string) =>
  splitLinks(text)
    .map((part) => part.text)
    .join('')

describe('splitLinks', () => {
  it('returns one text part when there is no link', () => {
    expect(splitLinks('Ingen kontakt med sensoren.')).toEqual([
      { type: 'text', text: 'Ingen kontakt med sensoren.' },
    ])
  })

  it('returns nothing for an empty text', () => {
    expect(splitLinks('')).toEqual([])
  })

  it('finds an https link and keeps the text around it', () => {
    expect(splitLinks('Godkjenn her https://example.com/x for å fortsette')).toEqual([
      { type: 'text', text: 'Godkjenn her ' },
      { type: 'link', text: 'https://example.com/x', href: 'https://example.com/x' },
      { type: 'text', text: ' for å fortsette' },
    ])
  })

  it('finds several links', () => {
    expect(splitLinks('https://a.no og https://b.no')).toEqual([
      { type: 'link', text: 'https://a.no', href: 'https://a.no/' },
      { type: 'text', text: ' og ' },
      { type: 'link', text: 'https://b.no', href: 'https://b.no/' },
    ])
  })

  it('keeps a query and a fragment in the link', () => {
    expect(splitLinks('https://x.no/a?b=1#c')).toEqual([
      { type: 'link', text: 'https://x.no/a?b=1#c', href: 'https://x.no/a?b=1#c' },
    ])
  })

  it('accepts an upper case protocol', () => {
    expect(splitLinks('HTTPS://x.no')[0].type).toBe('link')
  })

  it('leaves punctuation-only words as plain text', () => {
    expect(splitLinks('... ) «»')).toEqual([{ type: 'text', text: '... ) «»' }])
  })

  it('leaves leading and trailing sentence punctuation outside the link', () => {
    expect(splitLinks('(se «https://x.no/a»).')).toEqual([
      { type: 'text', text: '(se «' },
      { type: 'link', text: 'https://x.no/a', href: 'https://x.no/a' },
      { type: 'text', text: '»).' },
    ])
    expect(splitLinks('Åpne https://x.no/a!')[1]).toEqual({
      type: 'link',
      text: 'https://x.no/a',
      href: 'https://x.no/a',
    })
    expect(splitLinks('Er det https://x.no/a?')[1]).toMatchObject({ text: 'https://x.no/a' })
  })

  it('writes the parsed URL as the href', () => {
    expect(splitLinks('https://x.no')).toEqual([
      { type: 'link', text: 'https://x.no', href: 'https://x.no/' },
    ])
    // A zero-width space is not whitespace to `trim`, but the parsed href leaves it out.
    expect(splitLinks('https://x.no\u200b')).toEqual([
      { type: 'link', text: 'https://x.no\u200b', href: 'https://x.no/' },
    ])
  })

  it('needs the written start to be https://', () => {
    for (const text of ['https:example.com', 'https:/x.no', 'https:\\x.no', 'se:https://x.no']) {
      expect(splitLinks(text).every((part) => part.type === 'text')).toBe(true)
    }
    expect(splitLinks('(se)')).toEqual([{ type: 'text', text: '(se)' }])
  })

  it('does not make a link of a URL with a login', () => {
    expect(splitLinks('https://name:pass@evil.com')[0].type).toBe('text')
    expect(splitLinks('https://name@evil.com')[0].type).toBe('text')
  })

  it('leaves trailing punctuation outside the link', () => {
    expect(splitLinks('Se https://example.com/x.')).toEqual([
      { type: 'text', text: 'Se ' },
      { type: 'link', text: 'https://example.com/x', href: 'https://example.com/x' },
      { type: 'text', text: '.' },
    ])
    expect(splitLinks('se (https://example.com/x),')[1]).toEqual({
      type: 'link',
      text: 'https://example.com/x',
      href: 'https://example.com/x',
    })
  })

  it('keeps http, javascript and malformed words as plain text', () => {
    for (const text of ['http://example.com', 'javascript:alert(1)', 'https://', 'https:// x']) {
      expect(splitLinks(text).every((part) => part.type === 'text')).toBe(true)
    }
  })

  it('gives the original text back when the parts are joined', () => {
    for (const text of [
      'Kode ABC-123, åpne https://example.com/x.\nTakk  (http://no.no)',
      '«https://x.no/a»).\t(http://no.no)',
      '  https://x.no  ',
      'se:https://x.no https:example.com',
    ]) {
      expect(join(text)).toBe(text)
    }
  })
})
