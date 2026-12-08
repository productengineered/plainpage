/* A run from source never takes the plainpage:// scheme from the installed
 * app. Claiming it registered the repo's own Electron.app on macOS, so
 * links clicked anywhere opened a bare dev Electron. macOS only: that is
 * where the registration lives in Launch Services. */
import { execFileSync } from 'node:child_process'
import { expect, launch, sleep } from '../lib.mjs'

export const name = 'a run from source leaves the plainpage:// scheme to the installed app'

const handler = () =>
  execFileSync('osascript', ['-l', 'JavaScript', '-e',
    'ObjC.import("AppKit"); const r = $.NSWorkspace.sharedWorkspace.URLForApplicationToOpenURL($.NSURL.URLWithString("plainpage://open")); r.isNil() ? "none" : r.path.js'
  ]).toString().trim()

export async function run() {
  if (process.platform !== 'darwin') return
  const before = handler()
  const app = await launch({ files: { 'doc.md': '# Doc\n' } })
  try {
    await sleep(1500)
    const after = handler()
    expect(after.includes('node_modules'), `the dev Electron did not claim the scheme (${before} → ${after})`).toBe(false)
    expect(after, 'the handler is unchanged').toBe(before)
  } finally {
    await app.close()
  }
}
