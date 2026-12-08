import { markdownLanguage } from '@codemirror/lang-markdown'
import { Text } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { collectConstructSpecs, type DecoSpec } from './index'
import { destinationAt, unescapeDestination } from './links'

function specs(doc: string): DecoSpec[] {
  return collectConstructSpecs(
    markdownLanguage.parser.parse(doc),
    Text.of(doc.split('\n')),
    [{ from: 0, to: doc.length }]
  )
}

describe('construct 5: links', () => {
  it('inline link: brackets, parens, and URL all recede; text does not', () => {
    const doc = '[text](http://x.y)'
    const all = specs(doc)
    const marks = all.filter((s) => s.kind === 'mark' && s.class?.includes('fs-mark'))
    expect(marks.map((s) => [s.from, s.to])).toEqual([
      [0, 1],
      [5, 6],
      [6, 7],
      [7, 17],
      [17, 18]
    ])
    const url = all.find((s) => s.class?.includes('fs-url'))
    expect(url).toMatchObject({ from: 7, to: 17 })
    // 'text' (1..5) carries no receding class
    expect(all.some((s) => s.kind === 'mark' && (s.from ?? 0) >= 1 && (s.to ?? 0) <= 5)).toBe(
      false
    )
  })

  it('bare autolinks keep their URL readable — no recede on the URL span', () => {
    const doc = 'go to <https://a.example> now'
    const all = specs(doc)
    expect(all.some((s) => s.class?.includes('fs-url'))).toBe(false)
  })
})

describe('unescapeDestination', () => {
  it('drops CommonMark backslash escapes before ASCII punctuation', () => {
    expect(unescapeDestination('my\\_notes.md')).toBe('my_notes.md')
    expect(unescapeDestination('a\\(1\\).md')).toBe('a(1).md')
    expect(unescapeDestination('<my\\_notes v2.md>')).toBe('<my_notes v2.md>')
  })
  it('keeps any other backslash literal', () => {
    expect(unescapeDestination('C:\\notes\\a.md')).toBe('C:\\notes\\a.md')
    expect(unescapeDestination('plain.md')).toBe('plain.md')
  })
})

describe('destinationAt', () => {
  const at = (doc: string, needle: string): string | null =>
    destinationAt(markdownLanguage.parser.parse(doc), Text.of(doc.split('\n')), doc.indexOf(needle) + 1)
  it('a click on the text or the URL gives the same, unescaped destination', () => {
    const doc = 'see [notes](my\\_notes.md) here'
    expect(at(doc, 'notes]')).toBe('my_notes.md')
    expect(at(doc, 'my\\_')).toBe('my_notes.md')
  })
  it('an autolink keeps its URL as written; plain text has none', () => {
    expect(at('<https://x.y/a\\_b>', 'https')).toBe('https://x.y/a\\_b')
    expect(at('just text', 'text')).toBe(null)
  })
  it('a bare URL in the text stays clickable, as written', () => {
    expect(at('visit https://example.com/a_b now', 'example')).toBe('https://example.com/a_b')
  })
})
