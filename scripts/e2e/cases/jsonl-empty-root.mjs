/* A line holding just {} or [] says what it is in the detail pane, the way
 * an empty container nested inside a line does, instead of an empty body. */
import { expect, launch, sleep } from '../lib.mjs'

export const name = 'an empty object or array line shows its size in the detail pane'

export async function run() {
  const app = await launch({ files: { 'empty.jsonl': '{}\n[]\n{"a":{}}\n' } })
  try {
    await sleep(800)
    await app.until(`$.jsonl.visible && $.jsonl.selectedLine === 1`, { label: 'viewer on line 1' })
    expect(await app.evaluate(`document.querySelector('.jsonl-detail .jsonl-size')?.textContent`), '{} says so').toBe('{ 0 keys }')
    await app.key('ArrowDown', ['alt'])
    await app.until(`$.jsonl.selectedLine === 2`, { label: 'line 2' })
    expect(await app.evaluate(`document.querySelector('.jsonl-detail .jsonl-size')?.textContent`), '[] says so').toBe('[ 0 items ]')
    await app.key('ArrowDown', ['alt'])
    await app.until(`$.jsonl.selectedLine === 3`, { label: 'line 3' })
    expect(await app.evaluate(`document.querySelector('.jsonl-detail .jsonl-size')?.textContent`), 'a nested empty object keeps its fold label').toBe('{ 0 keys }')
  } finally {
    await app.close()
  }
}
