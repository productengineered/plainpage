/* A .jsonl file reads in the JSON Lines viewer: a line list with search,
 * the selected line as a tree, malformed lines flagged. ⌘E shows the raw
 * text in the plain editor (no markdown rewriting), and a save writes back
 * exactly the bytes edited. A markdown tab beside it keeps its own preview. */
import { readFile, writeFile } from 'node:fs/promises'
import { expect, launch, sleep } from '../lib.mjs'

export const name = 'JSON Lines files read in the line viewer and edit as raw text'

const DATA = [
  '{"id":1,"prompt":"Summarize the lecture","meta":{"week":3,"tags":["intro","ai"]}}',
  '{"id":2,"prompt":"List *three* ideas","score":12345678901234567890}',
  '',
  '{"id":3,"broken": }',
  '{"10":"ten","2":"two","note":"keys stay in file order"}'
].join('\n') + '\n'

export async function run() {
  const app = await launch({ files: { 'notes.md': '# Notes\n\ntext\n', 'data.jsonl': DATA } })
  try {
    await sleep(800)
    const ids = await app.evaluate(`$.tabs().tabs.map(t => t.docId)`)
    expect(ids.length, 'two tabs').toBe(2)
    await app.evaluate(`window.foolscap.tabActivate(${ids[1]})`)
    await app.until(`$.displayed() === ${ids[1]} && $.jsonl.visible`, { label: 'the viewer shows data.jsonl' })
    await sleep(300)

    expect(await app.previewVisible(), 'the markdown preview stays hidden').toBe(false)
    expect(await app.evaluate(`document.querySelector('.jsonl-count').textContent`), 'line count').toBe('4 lines')
    const numbers = await app.evaluate(`[...document.querySelectorAll('.jsonl-row-number')].map(n => n.textContent)`)
    expect(JSON.stringify(numbers), 'physical line numbers, blank line skipped').toBe('["1","2","4","5"]')
    expect(await app.evaluate(`document.querySelectorAll('.jsonl-row-error').length`), 'one malformed line').toBe(1)
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'first line selected').toBe(1)
    expect(await app.evaluate(`document.querySelector('.jsonl-detail h2').textContent`)).toBe('Line 1')
    expect(await app.evaluate(`[...document.querySelectorAll('.jsonl-tree .jsonl-key')].map(k => k.textContent).join(',')`), 'tree keys').toBe('id,prompt,meta,week,tags')

    // Arrow keys walk the list; the big number shows as written.
    await app.key('ArrowDown')
    await sleep(150)
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'down to line 2').toBe(2)
    expect(await app.evaluate(`[...document.querySelectorAll('.jsonl-tree .jsonl-number')].pop().textContent`)).toBe('12345678901234567890') // big numbers exactly as written
    await app.key('ArrowDown')
    await sleep(150)
    expect(await app.evaluate(`document.querySelector('.jsonl-error').textContent`), 'the parse error names its column').toBe('Not valid JSON: Unexpected "}" at column 19')
    await app.key('ArrowDown')
    await sleep(150)
    expect(await app.evaluate(`[...document.querySelectorAll('.jsonl-tree .jsonl-key')].map(k => k.textContent).join(',')`), 'integer-like keys keep file order').toBe('10,2,note')

    // ⌘F searches: the list filters and the count says so.
    await app.cmd('f')
    await sleep(150)
    expect(await app.evaluate(`document.activeElement?.className`), 'search field focused').toBe('jsonl-search')
    await app.type('lecture')
    await sleep(200)
    expect(await app.evaluate(`document.querySelector('.jsonl-count').textContent`)).toBe('1 of 4 lines')
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'the match is selected').toBe(1)
    await app.key('Escape')
    await sleep(150)
    expect(await app.evaluate(`document.querySelector('.jsonl-count').textContent`), 'Escape clears the search').toBe('4 lines')
    expect(await app.evaluate(`$.jsonl.visible`), 'and stays in the viewer').toBe(true)

    // ⌘G jumps to a line by number.
    await app.cmd('g')
    await sleep(150)
    await app.type('4')
    await app.key('Enter')
    await sleep(200)
    expect(await app.evaluate(`$.jsonl.selectedLine`), '⌘G 4 → line 4').toBe(4)

    // ⌘E: raw text in the editor, caret on the selected line, no markdown.
    await app.cmd('e')
    await sleep(400)
    expect(await app.evaluate(`$.jsonl.visible`), 'viewer hidden in the editor').toBe(false)
    expect(await app.evaluate(`view.state.doc.lineAt(view.state.selection.main.head).number`), 'caret on line 4').toBe(4)
    expect(await app.evaluate(`document.querySelectorAll('.cm-content .fs-mark').length`), 'no markdown decorations on *three*').toBe(0)

    // Fix line 4 and save: every other byte stays as it was.
    await app.evaluate(`(() => { const line = view.state.doc.line(4); view.dispatch({ changes: { from: line.from, to: line.to, insert: '{"id":3,"broken":null}' }, userEvent: 'input' }); return true })()`)
    await app.evaluate(`window.foolscap.exec('file-save')`)
    await app.until(`!$.tabs().tabs.find(t => t.docId === ${ids[1]}).dirty`, { label: 'saved' })
    const saved = await readFile(app.paths['data.jsonl'], 'utf8')
    expect(saved, 'only line 4 changed').toBe(DATA.replace('{"id":3,"broken": }', '{"id":3,"broken":null}'))

    // Back to the viewer: the fixed line now parses.
    await app.cmd('e')
    await app.until(`$.jsonl.visible`)
    await sleep(200)
    expect(await app.evaluate(`document.querySelectorAll('.jsonl-row-error').length`), 'no malformed lines left').toBe(0)
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'still on line 4').toBe(4)

    // A reload keeps the search, and the selection still obeys it: when
    // the selected line stops matching, the detail moves to a line that
    // does instead of showing one the list hides.
    await app.cmd('f')
    await sleep(150)
    await app.type('lecture')
    await sleep(200)
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'searching selects the match').toBe(1)
    const moved = saved
      .replace('Summarize the lecture', 'Summarize the talk')
      .replace('keys stay in file order', 'keys stay in lecture order')
    await writeFile(app.paths['data.jsonl'], moved)
    await app.until(`$.view.state.doc.toString().includes('Summarize the talk') && $.jsonl.selectedLine === 5`, { label: 'reloaded onto the line that still matches' })
    expect(await app.evaluate(`document.querySelector('.jsonl-count').textContent`), 'the search survives the reload').toBe('1 of 4 lines')
    expect(await app.evaluate(`document.querySelector('.jsonl-detail h2').textContent`), 'the detail shows the match').toBe('Line 5')
    await app.key('Escape')
    await sleep(150)

    // The markdown tab still previews in the markdown pane.
    await app.evaluate(`window.foolscap.tabActivate(${ids[0]})`)
    await app.until(`$.displayed() === ${ids[0]}`)
    await sleep(400)
    expect(await app.previewVisible(), 'notes.md previews').toBe(true)
    expect(await app.evaluate(`$.jsonl.visible`), 'the viewer is down for markdown').toBe(false)
    // …and its editor still decorates markdown (the check above can fail).
    await app.cmd('e')
    await sleep(400)
    expect(await app.evaluate(`document.querySelectorAll('.cm-content .fs-mark').length > 0`), 'markdown marks in notes.md').toBe(true)
  } finally {
    await app.close()
  }
}
