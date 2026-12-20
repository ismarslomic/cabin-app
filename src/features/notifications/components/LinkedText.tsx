import { splitLinks } from '@/shared/lib/links.ts'

// A text from the server where an `https:` link is tappable. `splitLinks` makes plain text and
// links, so nothing from the server is ever used as HTML. The link opens outside the app (the
// `external` class keeps Framework7's router from handling it).
export default function LinkedText({ text }: { text: string }) {
  return (
    <>
      {splitLinks(text).map((part, index) =>
        part.type === 'link' ? (
          <a
            key={index}
            href={part.href}
            className="external"
            target="_blank"
            rel="noopener noreferrer"
          >
            {part.text}
          </a>
        ) : (
          part.text
        ),
      )}
    </>
  )
}
