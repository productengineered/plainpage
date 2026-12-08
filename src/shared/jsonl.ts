/* JSON Lines: one JSON value per line (.jsonl, .ndjson). The buffer is the
 * file's text, exactly as for markdown; this module only reads it, for the
 * line list and the value tree the viewer shows (src/renderer/ui/jsonl-view.ts).
 * Nothing here ever writes a line back.
 *
 * The value parser is our own, not JSON.parse, because a viewer for checking
 * data must show what the file says: JSON.parse moves integer-like keys to
 * the front, keeps only the last of duplicate keys, and rounds numbers past
 * 2^53. Here objects keep every key in file order and numbers keep their
 * source text. */

export const JSONL_FILE = /\.(jsonl|ndjson)$/i

export function isJsonlPath(path: string | null): boolean {
  return path !== null && JSONL_FILE.test(path)
}

export type JsonValue =
  | { kind: 'object'; entries: Array<[string, JsonValue]> }
  | { kind: 'array'; items: JsonValue[] }
  | { kind: 'string'; value: string }
  | { kind: 'number'; text: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'null' }

export type ParseResult = { ok: true; value: JsonValue } | { ok: false; error: string }

export interface JsonlLine {
  /* 1-based physical line in the file; blank lines are skipped but counted. */
  number: number
  /* Buffer offset of the line's first non-blank character. */
  from: number
  /* The line's text, trimmed. */
  raw: string
}

const JSON_SPACE_START = /^[ \t\r]+/
const JSON_SPACE_END = /[ \t\r]+$/

/* The non-blank lines of a JSONL buffer. Splits on \n only and trims, so a
 * CRLF file counts one line per physical line. */
export function splitLines(text: string): JsonlLine[] {
  const lines: JsonlLine[] = []
  let start = 0
  let number = 1
  while (start <= text.length) {
    const end = text.indexOf('\n', start)
    const stop = end === -1 ? text.length : end
    const slice = text.slice(start, stop)
    // Only JSON's own whitespace is padding; anything else (a no-break
    // space, say) is part of the line, so parsing can reject it.
    const raw = slice.replace(JSON_SPACE_START, '').replace(JSON_SPACE_END, '')
    const lead = JSON_SPACE_START.exec(slice)?.[0].length ?? 0
    if (raw !== '') lines.push({ number, from: start + lead, raw })
    if (end === -1) break
    start = end + 1
    number++
  }
  return lines
}

/* The line a buffer offset falls on: the last line starting at or before
 * it, so an offset inside a blank run belongs to the line above. */
export function lineIndexAt(lines: readonly JsonlLine[], offset: number): number {
  let lo = 0
  let hi = lines.length - 1
  let found = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const line = lines[mid]
    if (line === undefined) break
    if (line.from <= offset) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return found
}

/* A one-line summary for the list: the raw text, cut at `max` characters. */
export function linePreview(raw: string, max = 80): string {
  return raw.length <= max ? raw : `${raw.slice(0, max)}…`
}

/* Case-insensitive search over the raw line text, as Parsely did: a match
 * on a key, a value, or the punctuation between them. */
export function lineMatches(line: JsonlLine, query: string): boolean {
  const q = query.trim().toLowerCase()
  return q === '' || line.raw.toLowerCase().includes(q)
}

/* Where a search hits in a run of displayed text, as [from, to) offsets
 * into the text itself, case-insensitively. Lowercasing can change a
 * string's length (İ becomes two code units), so offsets found in the
 * lowercased copy are only trusted when the lengths agree; otherwise each
 * position is compared on its own, which keeps every offset inside the
 * original text. */
export function matchOffsets(text: string, query: string): Array<[number, number]> {
  const q = query.trim().toLowerCase()
  const hits: Array<[number, number]> = []
  if (q === '') return hits
  const lower = text.toLowerCase()
  if (lower.length === text.length) {
    for (let at = lower.indexOf(q); at !== -1; at = lower.indexOf(q, at + q.length)) {
      hits.push([at, at + q.length])
    }
    return hits
  }
  for (let at = 0; at + q.length <= text.length; ) {
    if (text.slice(at, at + q.length).toLowerCase() === q) {
      hits.push([at, at + q.length])
      at += q.length
    } else {
      at++
    }
  }
  return hits
}

/* The JSON a line holds, pretty-printed from the tree: keys in file order,
 * duplicates kept, numbers as written. */
export function prettyJson(value: JsonValue, indent = 2, depth = 0): string {
  const pad = ' '.repeat(indent * (depth + 1))
  const close = ' '.repeat(indent * depth)
  switch (value.kind) {
    case 'object':
      if (value.entries.length === 0) return '{}'
      return `{\n${value.entries
        .map(([k, v]) => `${pad}${JSON.stringify(k)}: ${prettyJson(v, indent, depth + 1)}`)
        .join(',\n')}\n${close}}`
    case 'array':
      if (value.items.length === 0) return '[]'
      return `[\n${value.items.map((v) => `${pad}${prettyJson(v, indent, depth + 1)}`).join(',\n')}\n${close}]`
    case 'string':
      return JSON.stringify(value.value)
    case 'number':
      return value.text
    case 'bool':
      return value.value ? 'true' : 'false'
    case 'null':
      return 'null'
  }
}

/* A value as the copy menu hands it out: strings bare, the rest as JSON. */
export function plainValue(value: JsonValue): string {
  return value.kind === 'string' ? value.value : prettyJson(value)
}

class JsonError extends Error {}

/* Strict JSON (RFC 8259) for one line. Errors name the column, 1-based. */
export function parseJson(text: string): ParseResult {
  let i = 0
  const fail = (what: string): never => {
    throw new JsonError(`${what} at column ${i + 1}`)
  }
  const describe = (): string => (i >= text.length ? 'Unexpected end of line' : `Unexpected ${JSON.stringify(text[i])}`)
  const space = (): void => {
    while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\r' || text[i] === '\n')) i++
  }
  const literal = (word: string): void => {
    if (text.startsWith(word, i)) i += word.length
    else fail(describe())
  }
  const string = (): string => {
    // Opening quote already checked by the caller.
    i++
    let out = ''
    for (;;) {
      if (i >= text.length) fail('Unterminated string')
      const ch = text[i]
      if (ch === '"') {
        i++
        return out
      }
      if (ch === '\\') {
        const esc = text[i + 1]
        const simple: Record<string, string> = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }
        if (esc !== undefined && esc in simple) {
          out += simple[esc]
          i += 2
        } else if (esc === 'u') {
          const hex = text.slice(i + 2, i + 6)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            i++
            fail('Bad \\u escape')
          }
          out += String.fromCharCode(parseInt(hex, 16))
          i += 6
        } else {
          i++
          fail('Bad escape')
        }
        continue
      }
      if (ch < ' ') fail('Control character in string')
      out += ch
      i++
    }
  }
  const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
  const value = (depth: number): JsonValue => {
    if (depth > 512) fail('Nested too deeply')
    space()
    const ch = text[i]
    if (ch === '{') {
      i++
      const entries: Array<[string, JsonValue]> = []
      space()
      if (text[i] === '}') {
        i++
        return { kind: 'object', entries }
      }
      for (;;) {
        space()
        if (text[i] !== '"') fail(describe())
        const key = string()
        space()
        if (text[i] !== ':') fail(describe())
        i++
        entries.push([key, value(depth + 1)])
        space()
        if (text[i] === ',') {
          i++
          continue
        }
        if (text[i] === '}') {
          i++
          return { kind: 'object', entries }
        }
        fail(describe())
      }
    }
    if (ch === '[') {
      i++
      const items: JsonValue[] = []
      space()
      if (text[i] === ']') {
        i++
        return { kind: 'array', items }
      }
      for (;;) {
        items.push(value(depth + 1))
        space()
        if (text[i] === ',') {
          i++
          continue
        }
        if (text[i] === ']') {
          i++
          return { kind: 'array', items }
        }
        fail(describe())
      }
    }
    if (ch === '"') return { kind: 'string', value: string() }
    if (ch === 't') {
      literal('true')
      return { kind: 'bool', value: true }
    }
    if (ch === 'f') {
      literal('false')
      return { kind: 'bool', value: false }
    }
    if (ch === 'n') {
      literal('null')
      return { kind: 'null' }
    }
    NUMBER.lastIndex = i
    const match = NUMBER.exec(text)
    if (match && match[0] !== '' && match[0] !== '-') {
      i += match[0].length
      return { kind: 'number', text: match[0] }
    }
    return fail(describe())
  }
  try {
    const result = value(0)
    space()
    if (i < text.length) fail(describe())
    return { ok: true, value: result }
  } catch (err) {
    if (err instanceof JsonError) return { ok: false, error: err.message }
    throw err
  }
}
