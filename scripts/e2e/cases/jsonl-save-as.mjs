/* Save As that changes what a file is (data.jsonl → data.md) keeps the
 * reader's place: the line selected in the JSONL viewer is where the
 * markdown reading view and the editor caret pick up, not the top of the
 * file where the hidden editor caret sat. */
import { expect, launch, sleep } from '../lib.mjs'

export const name = 'Save As from JSON Lines to markdown keeps the selected line'

const DATA = Array.from({ length: 12 }, (_, i) => `{"n":${i + 1},"word":"line ${i + 1}"}`).join('\n') + '\n'

export async function run() {
  const app = await launch({ files: { 'data.jsonl': DATA }, env: { FOOLSCAP_E2E_SAVE_AS: 'data.md' } })
  try {
    await sleep(800)
    await app.until(`$.jsonl.visible`, { label: 'data.jsonl in its viewer' })
    await app.cmd('g')
    await sleep(150)
    await app.type('7')
    await app.key('Enter')
    await sleep(200)
    expect(await app.evaluate(`$.jsonl.selectedLine`), 'line 7 selected').toBe(7)

    await app.evaluate(`window.foolscap.exec('file-save-as')`)
    await app.until(`$.tabs().tabs.some(t => t.name === 'data.md') && !$.jsonl.visible`, { label: 'saved as data.md, out of the viewer' })
    await sleep(400)
    expect(await app.evaluate(`view.state.doc.lineAt(view.state.selection.main.head).number`), 'the caret carried line 7 across').toBe(7)
  } finally {
    await app.close()
  }
}
