/* A tab dragged out into its own window keeps the mode it had: a preview
 * tab still previews, an editor tab still edits, a JSON Lines tab still
 * shows its line list. The drag gesture itself is
 * renderer-only; the case calls the same IPC the drop sends. */
import { expect, launch, longDocument, sleep } from '../lib.mjs'

export const name = 'a dragged-out tab keeps its preview or editor mode'

async function detach(app, docId) {
  await app.evaluate(`window.foolscap.tabDetach(${docId}, 400, 300)`)
  const win = await app.nextWindow()
  await win.until(`!!window.__foolscap && $.displayed() === ${docId}`, { label: `tab ${docId} in its new window` })
  await sleep(500)
  return win
}

export async function run() {
  const files = { 'one.md': longDocument(), 'two.md': '# Two\n\ntext\n', 'three.md': '# Three\n\ntext\n', 'log.jsonl': '{"a":1}\n{"a":2}\n' }
  const app = await launch({ files })
  try {
    await sleep(800)
    const ids = await app.evaluate(`$.tabs().tabs.map(t => t.docId)`)
    expect(ids.length, 'four tabs').toBe(4)

    // A previewing tab, scrolled partway down, leaves in preview.
    await app.evaluate(`window.foolscap.tabActivate(${ids[0]})`)
    await app.until(`$.displayed() === ${ids[0]}`)
    await sleep(400)
    expect(await app.previewVisible(), 'one.md previews before the drag').toBe(true)
    await app.evaluate(`(document.querySelector('.preview').scrollTop = 1500, true)`)
    await sleep(400)
    const previewWin = await detach(app, ids[0])
    expect(await previewWin.previewVisible(), 'one.md still previews in its new window').toBe(true)
    const top = await previewWin.evaluate(`document.querySelector('.preview').scrollTop`)
    expect(top > 500, `one.md kept its place (scrollTop ${top})`).toBe(true)

    // An editing tab leaves in the editor.
    await app.evaluate(`window.foolscap.tabActivate(${ids[1]})`)
    await app.until(`$.displayed() === ${ids[1]}`)
    await sleep(300)
    await app.cmd('e')
    await sleep(400)
    expect(await app.previewVisible(), 'two.md edits before the drag').toBe(false)
    const editWin = await detach(app, ids[1])
    expect(await editWin.previewVisible(), 'two.md still edits in its new window').toBe(false)

    // A JSON Lines tab leaves in its viewer, not as raw text.
    await app.evaluate(`window.foolscap.tabActivate(${ids[3]})`)
    await app.until(`$.displayed() === ${ids[3]} && $.jsonl.visible`, { label: 'log.jsonl in its viewer' })
    const jsonlWin = await detach(app, ids[3])
    await jsonlWin.until(`$.jsonl.visible`, { label: 'log.jsonl still in its viewer in its new window' })

    // The window they left keeps its last tab, in preview.
    expect(await app.evaluate(`$.tabs().tabs.length`), 'one tab left behind').toBe(1)
  } finally {
    await app.close()
  }
}
