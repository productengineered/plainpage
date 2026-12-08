/* Moving from one table cell to the next keeps the page where it is.
 * The commit rebuilds the table widget; until CodeMirror measures the new
 * one it sizes it from the widget's estimate, and a one-line estimate for
 * a table taller than the window, scrolled into mid-table, recomputed
 * the viewport screens further down. The CodeMirror caret, which never
 * follows a cell edit, may also be parked anywhere. Neither may move the
 * page: the next cell has to open right under the pointer. */
import { expect, launch, sleep } from '../lib.mjs'

export const name = 'table grid: clicking the next cell after an edit does not scroll the page'

const filler = (label, n) => Array.from({ length: n }, (_, i) => `${label} paragraph ${i + 1} — some prose to give the page height.`).flatMap((l) => [l, ''])

// A table far taller than the window — long wrapped claims in the first
// column, short notes in the last — so the page can sit scrolled inside
// it, the way a long review table is worked through row by row.
const CLAIM = 'Led a cross-functional program that consolidated reporting, retired legacy tooling, and cut delivery time across every team that touched it'
const ROWS = 16
const doc = [
  '# Controls',
  '',
  ...filler('Intro', 6),
  '| Claim | Source | Notes |',
  '| ----- | ------ | ----- |',
  ...Array.from({ length: ROWS }, (_, i) => `| ${i + 1}. ${CLAIM}, then did it again. | ${CLAIM}. | Open |`),
  '',
  ...filler('Middle', 12),
  '## Later section',
  '',
  ...filler('Audit', 30)
].join('\n')

const cellAt = (row, col) => `(() => {
  const c = document.querySelector('.cm-content .fs-table-grid [data-row="${row}"][data-col="${col}"]')
  const r = c.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top }
})()`

const ROW = 10

async function scenario(app, parkCaret) {
  // Fresh doc state: caret parked (without scrolling), page at the top,
  // table in view.
  await app.evaluate(`(() => {
    const at = ${parkCaret === 'end' ? 'view.state.doc.length' : parkCaret === 'heading' ? `view.state.doc.toString().indexOf('## Later section')` : '0'}
    view.dispatch({ selection: { anchor: at } })
    view.scrollDOM.scrollTop = 0
  })()`)
  await sleep(300)
  // Scroll into the table: its top far above the window, the edited row
  // the top of the view.
  await app.evaluate(`(() => {
    const c = document.querySelector('.cm-content .fs-table-grid [data-row="${ROW}"][data-col="2"]').getBoundingClientRect()
    view.scrollDOM.scrollTop += c.top - 150
  })()`)
  expect(await app.evaluate(`document.querySelector('.cm-content .fs-table-grid').getBoundingClientRect().top < -1000`), `${parkCaret}: the table top is well above the window`).toBe(true)
  await sleep(300)

  const first = await app.evaluate(cellAt(ROW, 2))
  await app.click(first.x, first.y)
  await app.until(`document.querySelector('.fs-editing-cell')?.dataset.row === '${ROW}'`, { label: `${parkCaret}: editing row ${ROW}` })
  await app.type(' done')
  await sleep(150)

  const before = await app.evaluate(`view.scrollDOM.scrollTop`)
  const next = await app.evaluate(cellAt(ROW + 1, 2))
  await app.click(next.x, next.y)
  await app.until(`document.querySelector('.fs-editing-cell')?.dataset.row === '${ROW + 1}'`, { label: `${parkCaret}: editing row ${ROW + 1}` })
  // Let any measure cycles and deferred scrolls run out.
  await sleep(600)
  const after = await app.evaluate(`view.scrollDOM.scrollTop`)
  const landed = await app.evaluate(`document.querySelector('.fs-editing-cell').getBoundingClientRect().top`)
  expect(await app.evaluate(`view.state.doc.toString().includes('| Open done |')`), `${parkCaret}: the first edit committed`).toBe(true)
  expect(Math.abs(after - before) <= 2, `${parkCaret}: the page stays put (scrollTop ${before} → ${after})`).toBe(true)
  expect(Math.abs(landed - next.top) <= 2, `${parkCaret}: the edited cell stays under the pointer (top ${next.top} → ${landed})`).toBe(true)

  // Enter commits and moves down through the same rebuild: the page
  // holds there too.
  await app.type(' also')
  await app.key('Enter')
  await app.until(`document.querySelector('.fs-editing-cell')?.dataset.row === '${ROW + 2}'`, { label: `${parkCaret}: editing row ${ROW + 2}` })
  await sleep(600)
  const entered = await app.evaluate(`view.scrollDOM.scrollTop`)
  expect(await app.evaluate(`view.state.doc.toString().includes('| Open also |')`), `${parkCaret}: the second edit committed`).toBe(true)
  expect(Math.abs(entered - before) <= 2, `${parkCaret}: Enter keeps the page put (scrollTop ${before} → ${entered})`).toBe(true)

  // Escape out of the untouched cell, then put the text back for the
  // next run.
  await app.key('Escape')
  await app.evaluate(`view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: view.state.doc.toString().replace(/Open (done|also)/g, 'Open') } })`)
  await sleep(300)
}

export async function run() {
  const app = await launch({ files: { 'doc.md': doc } })
  try {
    await sleep(800)
    if (await app.previewVisible()) await app.cmd('e')
    await app.until(`!!document.querySelector('.cm-content .fs-table-grid table')`, { label: 'grid shown' })
    for (const park of ['start', 'heading', 'end']) await scenario(app, park)
  } finally {
    await app.close()
  }
}
