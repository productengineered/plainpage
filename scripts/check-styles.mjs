/* CLAUDE.md's design-token rule, checked: every color, font size, and
 * duration comes from src/renderer/styles/tokens.css (or a theme). In the
 * renderer's stylesheets and components this fails on
 *   - a hex color outside a custom-property declaration (--name: #…),
 *   - a font-size in px,
 *   - a literal duration in a transition or animation,
 *   - a hex color string in renderer TypeScript.
 * tokens.css and themes/ are where those values live, so they're skipped.
 * Run by `pnpm lint`. */
import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const RENDERER = join(ROOT, 'src/renderer')
const SKIP = [join(RENDERER, 'styles/tokens.css'), join(RENDERER, 'styles/themes')]

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (SKIP.some((s) => path === s || path.startsWith(`${s}/`))) continue
    if (entry.isDirectory()) yield* walk(path)
    else yield path
  }
}

const CSS_RULES = [
  { test: (line) => /#[0-9a-f]{3,8}\b/i.test(line) && !/^\s*--[\w-]+\s*:/.test(line), what: 'hex color (use a token)' },
  { test: (line) => /font-size\s*:\s*[\d.]+px/i.test(line), what: 'px font-size (use a token)' },
  { test: (line) => /(transition|animation)[\w-]*\s*:[^;]*\b\d+(\.\d+)?m?s\b/i.test(line), what: 'literal duration (use a --dur-* token)' }
]
const TS_RULES = [{ test: (line) => /['"`]#[0-9a-f]{3,8}['"`]/i.test(line), what: 'hex color string (use a token)' }]

const problems = []
for await (const path of walk(RENDERER)) {
  const rules = path.endsWith('.css') ? CSS_RULES : path.endsWith('.ts') && !path.endsWith('.test.ts') ? TS_RULES : null
  if (!rules) continue
  const lines = (await readFile(path, 'utf8')).split('\n')
  lines.forEach((line, i) => {
    if (line.includes('check-styles: allow')) return
    for (const rule of rules) if (rule.test(line)) problems.push(`${relative(ROOT, path)}:${i + 1}: ${rule.what}\n    ${line.trim()}`)
  })
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\ncheck-styles: ${problems.length} hardcoded value${problems.length === 1 ? '' : 's'} (CLAUDE.md, Design tokens)`)
  process.exit(1)
}
console.log('check-styles: clean')
