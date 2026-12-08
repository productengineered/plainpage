import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  isJsonlPath,
  lineIndexAt,
  lineMatches,
  linePreview,
  parseJson,
  plainValue,
  prettyJson,
  splitLines,
  matchOffsets,
  type JsonValue
} from './jsonl'

const fixture = (name: string): string => readFileSync(resolve(import.meta.dirname, '../../fixtures/jsonl', name), 'utf8')

const parsed = (text: string): JsonValue => {
  const result = parseJson(text)
  if (!result.ok) throw new Error(result.error)
  return result.value
}

describe('isJsonlPath', () => {
  it('knows .jsonl and .ndjson, in any case', () => {
    expect(isJsonlPath('/a/data.jsonl')).toBe(true)
    expect(isJsonlPath('C:\\a\\DATA.NDJSON')).toBe(true)
    expect(isJsonlPath('/a/notes.md')).toBe(false)
    expect(isJsonlPath('/a/data.json')).toBe(false)
    expect(isJsonlPath(null)).toBe(false)
  })
})

describe('splitLines', () => {
  it('skips blank lines but keeps physical numbering and offsets', () => {
    const text = '{"a":1}\n\n  {"b":2}\n'
    expect(splitLines(text)).toEqual([
      { number: 1, from: 0, raw: '{"a":1}' },
      { number: 3, from: 11, raw: '{"b":2}' }
    ])
    expect(text.slice(11, 18)).toBe('{"b":2}')
  })

  it('counts a CRLF file one line per physical line', () => {
    const lines = splitLines('{"a":1}\r\n{"b":2}\r\n\r\n{"c":3}')
    expect(lines.map((l) => [l.number, l.raw])).toEqual([
      [1, '{"a":1}'],
      [2, '{"b":2}'],
      [4, '{"c":3}']
    ])
  })

  it('returns nothing for an empty or blank buffer', () => {
    expect(splitLines('')).toEqual([])
    expect(splitLines('\n  \n')).toEqual([])
  })

  it('reads the Parsely samples', () => {
    expect(splitLines(fixture('sample_events.jsonl'))).toHaveLength(5)
    const malformed = splitLines(fixture('sample_malformed.jsonl'))
    expect(malformed).toHaveLength(9)
    const verdicts = malformed.map((l) => parseJson(l.raw).ok)
    expect(verdicts).toEqual([true, true, false, true, false, false, true, false, true])
    const broken = splitLines(fixture('sample_completely_broken.jsonl'))
    expect(broken).toHaveLength(7)
    expect(broken.every((l) => !parseJson(l.raw).ok)).toBe(true)
    for (const name of ['sample_products.jsonl', 'sample_weather.jsonl']) {
      for (const line of splitLines(fixture(name))) expect(parseJson(line.raw).ok, `${name}:${line.number}`).toBe(true)
    }
  })
})

describe('lineIndexAt', () => {
  const lines = splitLines('{"a":1}\n\n{"b":2}\n{"c":3}')
  it('maps an offset to the line it starts on or follows', () => {
    expect(lineIndexAt(lines, 0)).toBe(0)
    expect(lineIndexAt(lines, 8)).toBe(0) // the blank line belongs above
    expect(lineIndexAt(lines, 9)).toBe(1)
    expect(lineIndexAt(lines, 999)).toBe(2)
    expect(lineIndexAt([], 5)).toBe(0)
  })
})

describe('linePreview and lineMatches', () => {
  it('cuts long lines with an ellipsis', () => {
    expect(linePreview('abc', 5)).toBe('abc')
    expect(linePreview('abcdefgh', 5)).toBe('abcde…')
  })
  it('matches raw text without regard to case or padding', () => {
    const line = { number: 1, from: 0, raw: '{"Prompt":"Hello"}' }
    expect(lineMatches(line, '  hello ')).toBe(true)
    expect(lineMatches(line, 'prompt')).toBe(true)
    expect(lineMatches(line, 'bye')).toBe(false)
    expect(lineMatches(line, '')).toBe(true)
  })
})

describe('parseJson fidelity', () => {
  it('keeps keys in file order, integer-like keys included', () => {
    const value = parsed('{"10":1,"2":2,"a":3}')
    expect(value.kind === 'object' && value.entries.map(([k]) => k)).toEqual(['10', '2', 'a'])
  })

  it('keeps duplicate keys', () => {
    const value = parsed('{"a":1,"a":2}')
    expect(value.kind === 'object' && value.entries.map(([k, v]) => [k, v.kind === 'number' && v.text])).toEqual([
      ['a', '1'],
      ['a', '2']
    ])
  })

  it('keeps numbers as written', () => {
    expect(parsed('12345678901234567890')).toEqual({ kind: 'number', text: '12345678901234567890' })
    expect(parsed('1.0')).toEqual({ kind: 'number', text: '1.0' })
    expect(parsed('-2.5e-3')).toEqual({ kind: 'number', text: '-2.5e-3' })
  })

  it('decodes string escapes', () => {
    expect(parsed('"a\\n\\t\\"\\u00e9\\/"')).toEqual({ kind: 'string', value: 'a\n\t"é/' })
  })

  it('reads every value kind', () => {
    expect(parsed(' [true, false, null, {}, []] ')).toEqual({
      kind: 'array',
      items: [
        { kind: 'bool', value: true },
        { kind: 'bool', value: false },
        { kind: 'null' },
        { kind: 'object', entries: [] },
        { kind: 'array', items: [] }
      ]
    })
  })
})

describe('parseJson errors', () => {
  const error = (text: string): string => {
    const result = parseJson(text)
    if (result.ok) throw new Error(`parsed: ${text}`)
    return result.error
  }
  it('names what went wrong and where', () => {
    expect(error('{"a":1,}')).toBe('Unexpected "}" at column 8')
    expect(error('{"a":1')).toBe('Unexpected end of line at column 7')
    expect(error('{"a": undefined}')).toBe('Unexpected "u" at column 7')
    expect(error('not json')).toBe('Unexpected "n" at column 1')
    expect(error('12345 but')).toBe('Unexpected "b" at column 7')
    expect(error('"abc')).toBe('Unterminated string at column 5')
    expect(error('"\\x"')).toBe('Bad escape at column 3')
    expect(error('"\\u12"')).toBe('Bad \\u escape at column 3')
    expect(error('"a\tb"')).toBe('Control character in string at column 3')
    expect(error('01')).toBe('Unexpected "1" at column 2')
    expect(error('-')).toBe('Unexpected "-" at column 1')
    expect(error('[1 2]')).toBe('Unexpected "2" at column 4')
    expect(error('{1:2}')).toBe('Unexpected "1" at column 2')
    expect(error('{"a" 1}')).toBe('Unexpected "1" at column 6')
    expect(error('tru')).toBe('Unexpected "t" at column 1')
  })
  it('refuses absurd nesting instead of overflowing the stack', () => {
    expect(error('['.repeat(600) + ']'.repeat(600))).toMatch(/^Nested too deeply/)
  })
})

describe('prettyJson and plainValue', () => {
  it('pretty-prints from the tree, keeping order, duplicates, and number text', () => {
    expect(prettyJson(parsed('{"b":1.0,"a":[1,{"c":null}],"b":"x","e":{},"f":[]}'))).toBe(
      '{\n  "b": 1.0,\n  "a": [\n    1,\n    {\n      "c": null\n    }\n  ],\n  "b": "x",\n  "e": {},\n  "f": []\n}'
    )
    expect(prettyJson(parsed('true'))).toBe('true')
  })
  it('hands strings out bare and everything else as JSON', () => {
    expect(plainValue(parsed('"hi"'))).toBe('hi')
    expect(plainValue(parsed('false'))).toBe('false')
    expect(plainValue(parsed('[1]'))).toBe('[\n  1\n]')
  })
})

describe('splitLines whitespace', () => {
  it('trims only JSON whitespace, so a no-break space stays and fails to parse', () => {
    const [line] = splitLines('\u00a0{"a":1}')
    expect(line?.raw).toBe('\u00a0{"a":1}')
    expect(line?.from).toBe(0)
    expect(parseJson(line?.raw ?? '').ok).toBe(false)
  })
  it('still trims spaces, tabs and a CR around a line', () => {
    expect(splitLines(' \t{"a":1} \r\n')).toEqual([{ number: 1, from: 2, raw: '{"a":1}' }])
  })
})

describe('matchOffsets', () => {
  it('finds case-insensitive hits in the text', () => {
    expect(matchOffsets('Ab ab AB', 'ab')).toEqual([[0, 2], [3, 5], [6, 8]])
    expect(matchOffsets('anything', '  ')).toEqual([])
  })
  it('keeps offsets inside the text when lowercasing changes its length', () => {
    // 'İ' lowercases to two code units; the x is still at offset 1.
    expect(matchOffsets('İx', 'x')).toEqual([[1, 2]])
    expect(matchOffsets('İxİx', 'x')).toEqual([[1, 2], [3, 4]])
  })
})
