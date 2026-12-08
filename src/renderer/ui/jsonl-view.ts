import {
  lineIndexAt,
  lineMatches,
  matchOffsets,
  linePreview,
  parseJson,
  plainValue,
  prettyJson,
  splitLines,
  type JsonValue,
  type JsonlLine,
  type ParseResult
} from '../../shared/jsonl'
import { copyButton } from './preview'

/* The reading pane for a JSON Lines file (.jsonl, .ndjson), in the place
 * the markdown preview takes for a markdown file: ⌘E toggles between it and
 * the raw text in the editor. A line list on the left (search filters it),
 * the selected line's value as a collapsible tree on the right — Parsely's
 * layout, brought into Plainpage.
 *
 * Read-only: nothing here writes to the buffer. Everything is built with
 * createElement and textContent — file content never becomes markup.
 *
 * The list is virtual (fixed row height, only the rows in view exist) and
 * a line is parsed only when its row shows or it is selected, so a file of
 * tens of thousands of lines opens as fast as a short one. */

/* How many rows above and below the viewport stay built, so a fast scroll
 * never shows blank rows. */
const OVERSCAN = 8

type Move = 'next' | 'previous' | 'page-down' | 'page-up' | 'first' | 'last'

export class JsonlView {
  private readonly el: HTMLElement
  private readonly search: HTMLInputElement
  private readonly rows: HTMLElement
  private readonly spacer: HTMLElement
  private readonly count: HTMLElement
  private readonly detail: HTMLElement
  private readonly jump: HTMLFormElement
  private readonly jumpInput: HTMLInputElement
  visible = false

  private lines: JsonlLine[] = []
  /* Indices into `lines` that pass the search, in order. */
  private shown: number[] = []
  private parsed = new Map<number, ParseResult>()
  /* Index into `lines` of the selected line, or -1. */
  private selected = -1
  private rowHeight = 0
  private query = ''

  constructor() {
    this.el = document.createElement('div')
    this.el.className = 'jsonl-view'
    this.el.tabIndex = -1
    this.el.hidden = true

    const list = document.createElement('aside')
    list.className = 'jsonl-list'

    this.search = document.createElement('input')
    this.search.type = 'search'
    this.search.className = 'jsonl-search'
    this.search.placeholder = 'Search lines'
    this.search.setAttribute('aria-label', 'Search lines')
    this.search.spellcheck = false
    this.search.addEventListener('input', () => this.applySearch(this.search.value))

    this.rows = document.createElement('div')
    this.rows.className = 'jsonl-rows'
    this.rows.tabIndex = 0
    this.rows.setAttribute('role', 'listbox')
    this.rows.setAttribute('aria-label', 'Lines')
    this.spacer = document.createElement('div')
    this.spacer.className = 'jsonl-spacer'
    this.rows.append(this.spacer)
    this.rows.addEventListener('scroll', () => this.paintRows())
    // A taller window shows more rows than were built.
    new ResizeObserver(() => this.paintRows()).observe(this.rows)
    this.rows.addEventListener('mousedown', (event) => {
      const row = event.target instanceof Element ? event.target.closest<HTMLElement>('.jsonl-row') : null
      if (!row) return
      this.select(Number(row.dataset['index']))
    })

    this.count = document.createElement('div')
    this.count.className = 'jsonl-count'

    this.jump = document.createElement('form')
    this.jump.className = 'jsonl-jump'
    this.jump.hidden = true
    this.jumpInput = document.createElement('input')
    this.jumpInput.type = 'text'
    this.jumpInput.inputMode = 'numeric'
    this.jumpInput.placeholder = 'Go to line'
    this.jumpInput.setAttribute('aria-label', 'Go to line')
    this.jump.append(this.jumpInput)
    // Enter is handled in onKey; a submit must never reload the page.
    this.jump.addEventListener('submit', (event) => event.preventDefault())
    this.jumpInput.addEventListener('blur', () => this.finishJump(false))

    list.append(this.search, this.jump, this.rows, this.count)

    this.detail = document.createElement('section')
    this.detail.className = 'jsonl-detail'
    this.detail.tabIndex = -1

    this.el.append(list, this.detail)
    this.el.addEventListener('keydown', (event) => this.onKey(event))
    // ⌘C (Edit ▸ Copy) with no text selected copies the selected line,
    // pretty-printed; a selection copies as usual.
    this.el.addEventListener('copy', (event) => {
      if ((window.getSelection()?.toString() ?? '') !== '' || !event.clipboardData) return
      const text = this.lineText()
      if (text === null) return
      event.preventDefault()
      event.clipboardData.setData('text/plain', text)
    })
    document.body.append(this.el)
  }

  /* Same contract as Preview.show: resolves true once the pane shows this
   * text. `nearPos` is a buffer offset; the line holding it is selected. */
  show(text: string, _docDir: string | null, nearPos: number): Promise<boolean> {
    // A tab switch hides the pane first, so showing a visible pane is a
    // reload of this file: a reader typing in the search or jump field
    // keeps typing there.
    const active = document.activeElement
    const typing = this.visible && (active === this.search || active === this.jumpInput)
    this.lines = splitLines(text)
    this.parsed.clear()
    this.el.hidden = false
    this.visible = true
    this.rowHeight = this.measureRow()
    this.applySearch(this.query, false)
    // A reload keeps the search; the line at nearPos may no longer match
    // it, and the detail must never show a line the list hides.
    const near = this.lines.length === 0 ? -1 : lineIndexAt(this.lines, nearPos)
    this.select(this.shown.includes(near) ? near : (this.shown[0] ?? -1), 'center')
    if (!typing) this.focus()
    return Promise.resolve(true)
  }

  /* A search belongs to one visit to one file: the next show (another tab,
   * or this one after ⌘E) starts unfiltered. A reload re-shows without
   * hiding, so it keeps the search. */
  hide(): void {
    this.finishJump(false)
    this.el.hidden = true
    this.visible = false
    this.query = ''
    this.search.value = ''
    if ('highlights' in CSS) CSS.highlights.delete('fs-jsonl-match')
  }

  focus(): void {
    this.rows.focus({ preventScroll: true })
  }

  /* ⌘F: the search field filters the list; a seed (a selection) fills it. */
  openFind(seed?: string): void {
    if (seed !== undefined) {
      this.search.value = seed
      this.applySearch(seed)
    }
    this.search.focus()
    this.search.select()
  }

  /* ⌘G: jump to a line by its number in the file. */
  openJump(): void {
    if (this.lines.length === 0) return
    this.jump.hidden = false
    const last = this.lines[this.lines.length - 1]?.number ?? 1
    this.jumpInput.placeholder = `Go to line (1–${last})`
    this.jumpInput.value = ''
    this.jumpInput.focus()
  }

  /* Where the reader is, as a buffer offset: the selected line's start, so
   * ⌘E lands the editor on that line and a reopen comes back to it. */
  visibleAnchor(): { pos: number; top: number } | null {
    const line = this.lines[this.selected]
    if (!line) return null
    return { pos: line.from, top: this.detail.getBoundingClientRect().top }
  }

  /* The selected line's number in the file (the e2e suite reads it). */
  get selectedLine(): number | null {
    return this.lines[this.selected]?.number ?? null
  }

  /* ---- list ---- */

  private measureRow(): number {
    const probe = this.row(0)
    probe.style.visibility = 'hidden'
    this.spacer.append(probe)
    const height = probe.getBoundingClientRect().height
    probe.remove()
    return height > 0 ? height : 28
  }

  private applySearch(query: string, keepSelection = true): void {
    this.query = query
    this.shown = []
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i]
      if (line && lineMatches(line, query)) this.shown.push(i)
    }
    this.spacer.style.height = `${this.shown.length * this.rowHeight}px`
    const total = this.lines.length
    const noun = total === 1 ? 'line' : 'lines'
    this.count.textContent =
      query.trim() === '' ? `${total} ${noun}` : `${this.shown.length} of ${total} ${noun}`
    if (keepSelection) {
      // The selection follows the filter: kept when it still matches,
      // otherwise the first match takes over.
      if (!this.shown.includes(this.selected)) this.select(this.shown[0] ?? -1)
      else this.paintRows()
      this.paintDetail()
    } else {
      this.paintRows()
    }
  }

  private paintRows(): void {
    if (!this.visible) return
    const h = this.rowHeight
    const first = Math.max(0, Math.floor(this.rows.scrollTop / h) - OVERSCAN)
    const last = Math.min(this.shown.length, Math.ceil((this.rows.scrollTop + this.rows.clientHeight) / h) + OVERSCAN)
    const built: HTMLElement[] = []
    for (let slot = first; slot < last; slot++) {
      const index = this.shown[slot]
      if (index === undefined) continue
      const row = this.row(index)
      row.style.transform = `translateY(${slot * h}px)`
      built.push(row)
    }
    this.spacer.replaceChildren(...built)
    this.highlight()
  }

  private row(index: number): HTMLElement {
    const line = this.lines[index]
    const row = document.createElement('div')
    row.className = 'jsonl-row'
    row.dataset['index'] = String(index)
    row.setAttribute('role', 'option')
    row.setAttribute('aria-selected', String(index === this.selected))
    if (!line) return row
    const number = document.createElement('span')
    number.className = 'jsonl-row-number'
    number.textContent = String(line.number)
    const text = document.createElement('span')
    text.className = 'jsonl-row-text jsonl-match-scope'
    text.textContent = linePreview(line.raw)
    row.append(number, text)
    if (!this.parse(index).ok) {
      row.classList.add('jsonl-row-error')
      row.title = 'This line is not valid JSON'
    }
    return row
  }

  private parse(index: number): ParseResult {
    let result = this.parsed.get(index)
    if (!result) {
      result = parseJson(this.lines[index]?.raw ?? '')
      this.parsed.set(index, result)
    }
    return result
  }

  private indexOfNumber(number: number): number {
    const found = this.lines.findIndex((l) => l.number >= number)
    return found === -1 ? this.lines.length - 1 : found
  }

  private select(index: number, block: 'nearest' | 'center' = 'nearest'): void {
    this.selected = index
    const slot = this.shown.indexOf(index)
    if (slot !== -1) {
      const top = slot * this.rowHeight
      const view = this.rows.clientHeight
      if (block === 'center') this.rows.scrollTop = Math.max(0, top - view / 2 + this.rowHeight / 2)
      else if (top < this.rows.scrollTop) this.rows.scrollTop = top
      else if (top + this.rowHeight > this.rows.scrollTop + view) this.rows.scrollTop = top + this.rowHeight - view
    }
    this.paintRows()
    this.paintDetail()
  }

  /* Up/Down within the filtered list; Page and Home/End too. */
  private step(move: Move): void {
    if (this.shown.length === 0) return
    const slot = Math.max(0, this.shown.indexOf(this.selected))
    const page = Math.max(1, Math.floor(this.rows.clientHeight / this.rowHeight) - 1)
    const last = this.shown.length - 1
    const target = { next: slot + 1, previous: slot - 1, 'page-down': slot + page, 'page-up': slot - page, first: 0, last }[move]
    const index = this.shown[Math.min(last, Math.max(0, target))]
    if (index !== undefined) this.select(index)
  }

  private finishJump(go: boolean): void {
    if (this.jump.hidden) return
    const number = Number.parseInt(this.jumpInput.value, 10)
    this.jump.hidden = true
    if (go && Number.isFinite(number)) {
      // A jump leaves any filter behind: the line must be in the list.
      if (this.query !== '') {
        this.search.value = ''
        this.applySearch('', false)
      }
      this.select(this.indexOfNumber(number), 'center')
    }
    this.focus()
  }

  private onKey(event: KeyboardEvent): void {
    const target = event.target
    const mod = event.metaKey || event.ctrlKey
    if (target === this.jumpInput) {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault()
        event.stopPropagation()
        this.finishJump(event.key === 'Enter')
      }
      return
    }
    if (target === this.search) {
      if (event.key === 'Escape') {
        // Escape clears the search before it leaves the pane.
        event.preventDefault()
        event.stopPropagation()
        if (this.search.value !== '') {
          this.search.value = ''
          this.applySearch('')
        }
        this.focus()
      } else if (event.key === 'ArrowDown' || event.key === 'Enter') {
        event.preventDefault()
        this.focus()
        if (event.key === 'ArrowDown') this.step('next')
      }
      return
    }
    if (mod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'g') {
      event.preventDefault()
      event.stopPropagation()
      this.openJump()
      return
    }
    const inList = target === this.rows || this.rows.contains(target as Node)
    const lineKey = event.altKey || inList
    if (!lineKey || mod) return
    const moves: Record<string, Move> = {
      ArrowDown: 'next',
      ArrowUp: 'previous',
      PageDown: 'page-down',
      PageUp: 'page-up',
      Home: 'first',
      End: 'last'
    }
    const move = moves[event.key]
    // ⌥↑/⌥↓ step lines from anywhere in the pane; the rest only in the list.
    if (move === undefined || (event.altKey && move !== 'next' && move !== 'previous')) return
    event.preventDefault()
    this.step(move)
  }

  /* The selected line as the copy commands hand it out: pretty JSON, or
   * the raw text of a line that doesn't parse. */
  private lineText(): string | null {
    const line = this.lines[this.selected]
    if (!line) return null
    const result = this.parse(this.selected)
    return result.ok ? prettyJson(result.value) : line.raw
  }

  private copyLine(): Promise<boolean> {
    const text = this.lineText()
    if (text === null) return Promise.resolve(false)
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false
    )
  }

  /* ---- detail ---- */

  private paintDetail(): void {
    const line = this.lines[this.selected]
    if (!line) {
      const empty = document.createElement('p')
      empty.className = 'jsonl-empty'
      empty.textContent = this.lines.length === 0 ? 'This file has no lines yet.' : 'No lines match.'
      this.detail.replaceChildren(empty)
      return
    }
    const header = document.createElement('header')
    header.className = 'jsonl-detail-header'
    const title = document.createElement('h2')
    title.textContent = `Line ${line.number}`
    header.append(title, copyButton('Copy line as JSON', () => this.copyLine()))

    const result = this.parse(this.selected)
    const body = document.createElement('div')
    body.className = 'jsonl-tree jsonl-match-scope'
    if (result.ok) {
      body.append(this.root(result.value))
    } else {
      const error = document.createElement('p')
      error.className = 'jsonl-error'
      error.textContent = `Not valid JSON: ${result.error}`
      const raw = document.createElement('pre')
      raw.className = 'jsonl-raw'
      raw.textContent = line.raw
      body.append(error, raw)
    }
    this.detail.replaceChildren(header, body)
    this.detail.scrollTop = 0
    this.highlight()
  }

  /* The line's own value. An empty object or array has no rows to lay
   * out, so it says what it is, as a nested empty one does in its fold. */
  private root(value: JsonValue): HTMLElement {
    const empty =
      (value.kind === 'object' && value.entries.length === 0) || (value.kind === 'array' && value.items.length === 0)
    if (!empty) return this.tree(value)
    const size = document.createElement('p')
    size.className = 'jsonl-size'
    size.textContent = value.kind === 'object' ? '{ 0 keys }' : '[ 0 items ]'
    return size
  }

  /* The top level lays its keys (or items) out as rows; nested containers
   * fold. */
  private tree(value: JsonValue): HTMLElement {
    if (value.kind === 'object') return this.entries(value.entries.map(([k, v]) => [k, v, 'key']))
    if (value.kind === 'array') return this.entries(value.items.map((v, i) => [`[${i}]`, v, 'index']))
    const wrap = document.createElement('div')
    wrap.className = 'jsonl-entries'
    wrap.append(this.scalar(value))
    return wrap
  }

  private entries(list: Array<[string, JsonValue, 'key' | 'index']>): HTMLElement {
    const wrap = document.createElement('div')
    wrap.className = 'jsonl-entries'
    for (const [label, value, kind] of list) wrap.append(this.entry(label, value, kind))
    return wrap
  }

  private entry(label: string, value: JsonValue, kind: 'key' | 'index'): HTMLElement {
    const name = document.createElement('span')
    name.className = kind === 'key' ? 'jsonl-key' : 'jsonl-index'
    name.textContent = label
    if (value.kind === 'object' || value.kind === 'array') {
      const fold = document.createElement('details')
      fold.className = 'jsonl-entry jsonl-fold'
      fold.open = true
      const summary = document.createElement('summary')
      const size = document.createElement('span')
      size.className = 'jsonl-size'
      const n = value.kind === 'object' ? value.entries.length : value.items.length
      size.textContent =
        value.kind === 'object' ? `{ ${n} ${n === 1 ? 'key' : 'keys'} }` : `[ ${n} ${n === 1 ? 'item' : 'items'} ]`
      summary.append(name, size)
      fold.append(summary, this.tree(value))
      return fold
    }
    const row = document.createElement('div')
    row.className = 'jsonl-entry jsonl-pair'
    row.append(name, this.scalar(value))
    return row
  }

  private scalar(value: JsonValue): HTMLElement {
    const span = document.createElement('span')
    span.className = `jsonl-value jsonl-${value.kind}`
    // Strings read as text: decoded, wrapped, line breaks shown as breaks.
    // Their color and the quotes the stylesheet draws keep "42" apart
    // from 42.
    span.textContent = plainValue(value)
    return span
  }

  /* ---- search highlight ---- */

  private highlight(): void {
    if (!('highlights' in CSS)) return
    const q = this.query.trim().toLowerCase()
    if (q === '') {
      CSS.highlights.delete('fs-jsonl-match')
      return
    }
    const ranges: Range[] = []
    for (const scope of this.el.querySelectorAll('.jsonl-match-scope')) {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const [from, to] of matchOffsets(node.textContent ?? '', q)) {
          const range = document.createRange()
          range.setStart(node, from)
          range.setEnd(node, to)
          ranges.push(range)
        }
      }
    }
    CSS.highlights.set('fs-jsonl-match', new Highlight(...ranges))
  }
}
