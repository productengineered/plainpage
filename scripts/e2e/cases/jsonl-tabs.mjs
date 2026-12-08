/* JSON Lines tabs live alongside each other: a search stays with the visit
 * it was typed in, a tab comes back on its line, a file appended to from
 * outside keeps the selection, markdown-only commands decline politely,
 * and the view toggles leave the raw text alone. */
import { readFile, writeFile } from 'node:fs/promises'
import { expect, launch, sleep } from '../lib.mjs'

export const name = 'JSON Lines tabs keep their own search, line, and text'

const A = ['{"n":1,"w":"alpha"}', '{"n":2,"w":"beta"}', '{"n":3,"w":"gamma"}'].join('\n') + '\n'
const B = ['{"k":"one"}', '{"k":"two"}'].join('\n') + '\n'

const count = (app) => app.evaluate(`document.querySelector('.jsonl-count').textContent`)
const toast = (app, text) =>
  app.until(`[...document.querySelectorAll('.notice')].some(t => t.textContent.includes(${JSON.stringify(text)}))`, { label: `toast "${text}"` })

export async function run() {
  const app = await launch({ files: { 'a.jsonl': A, 'b.jsonl': B } })
  try {
    await sleep(800)
    const [a, b] = await app.evaluate(`$.tabs().tabs.map(t => t.docId)`)
    await app.evaluate(`window.foolscap.tabActivate(${a})`)
    await app.until(`$.displayed() === ${a} && $.jsonl.visible`)
    await sleep(200)

    // Search a.jsonl, then visit b.jsonl: it opens unfiltered.
    await app.cmd('f'); await sleep(100)
    await app.type('gamma'); await sleep(200)
    expect(await count(app), 'a.jsonl filtered').toBe('1 of 3 lines')
    expect(await app.evaluate(`$.jsonl.selectedLine`)).toBe(3)
    await app.evaluate(`window.foolscap.tabActivate(${b})`)
    await app.until(`$.displayed() === ${b} && $.jsonl.visible`)
    await sleep(200)
    expect(await count(app), 'b.jsonl is not filtered by a.jsonl’s search').toBe('2 lines')

    // Back to a.jsonl: still the viewer, still on line 3.
    await app.evaluate(`window.foolscap.tabActivate(${a})`)
    await app.until(`$.displayed() === ${a} && $.jsonl.visible`)
    await sleep(200)
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'a.jsonl comes back on line 3').toBe(3)

    // Appended from outside: the list grows, the selection holds.
    await writeFile(app.paths['a.jsonl'], A + '{"n":4,"w":"delta"}\n')
    await app.until(`document.querySelector('.jsonl-count').textContent === '4 lines'`, { timeout: 10000, label: 'reload shows 4 lines' })
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'still on line 3 after the reload').toBe(3)

    // Markdown-only commands say so instead of rendering data as markdown.
    await app.evaluate(`window.foolscap.exec('export-html')`)
    await toast(app, 'for markdown documents')
    // Rich-text copy too — refused with the reason, not reported as a
    // copy that failed to build.
    await app.evaluate(`[...document.querySelectorAll('.notice')].forEach(t => t.remove())`)
    await app.cmd('k'); await sleep(150)
    await app.type('rich text')
    await sleep(150)
    await app.key('Enter')
    await toast(app, 'for markdown documents')
    await sleep(300)
    expect(await app.evaluate(`[...document.querySelectorAll('.notice')].some(t => t.textContent.includes('could not be built'))`), 'no build-failure toast').toBe(false)

    // In the raw editor, the view toggles run and change no text.
    await app.cmd('e'); await sleep(300)
    for (const title of ['Toggle Table Grid', 'Toggle Typewriter Mode', 'Toggle Focus Mode', 'Toggle Outline']) {
      await app.cmd('k'); await sleep(150)
      await app.type(title.replace('Toggle ', '').toLowerCase().split(' ')[0])
      await sleep(150)
      await app.key('Enter'); await sleep(200)
    }
    expect(await app.evaluate(`view.state.doc.toString()`), 'raw text untouched').toBe(A + '{"n":4,"w":"delta"}\n')
    expect(await app.evaluate(`$.tabs().tabs.find(t => t.docId === ${a}).dirty`), 'not dirty').toBe(false)
    expect(await readFile(app.paths['a.jsonl'], 'utf8'), 'file untouched').toBe(A + '{"n":4,"w":"delta"}\n')
  } finally {
    await app.close()
  }
}
