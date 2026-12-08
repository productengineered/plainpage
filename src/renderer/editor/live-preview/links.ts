import { syntaxTree } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import type { Extension, Text } from '@codemirror/state'
import type { SyntaxNode, SyntaxNodeRef, Tree } from '@lezer/common'
import { openDocLink } from '../../ui/doc-links'
import type { CollectCtx } from './index'

/* Construct 5: links. The text stays live (accent, via the highlighter);
 * the URL and the []() punctuation recede like any other mark. Bare
 * autolinks are exempt — their URL *is* the content, so ghosting it would
 * make it unreadable. */

export function collectLinks(node: SyntaxNodeRef, ctx: CollectCtx): void {
  if (node.name === 'LinkMark') {
    ctx.push({ kind: 'mark', from: node.from, to: node.to, class: 'fs-mark' })
  } else if (node.name === 'URL' && node.node.parent?.name === 'Link') {
    ctx.push({ kind: 'mark', from: node.from, to: node.to, class: 'fs-mark fs-url' })
  }
}

/* A link destination as written in source holds CommonMark backslash
 * escapes — `my\_notes.md` names `my_notes.md`. The preview's hrefs arrive
 * already decoded by the shared pipeline; the editor reads raw source, so
 * it undoes them here. Only ASCII punctuation is escapable; any other
 * backslash is literal. Autolinks take no escapes. */
export function unescapeDestination(text: string): string {
  return text.replace(/\\([!-/:-@[-`{-~])/g, '$1')
}

/* The destination of the link at `pos`, whether the click lands on its
 * text or its URL, ready for the resolver: a markdown link's escapes
 * undone, an autolink's URL as written. Pure over the tree for tests. */
export function destinationAt(tree: Tree, doc: Text, pos: number): string | null {
  for (let node: SyntaxNode | null = tree.resolveInner(pos, 0); node; node = node.parent) {
    // A URL node: a link's destination, an <autolink>'s, or a bare GFM
    // URL straight in the text. Only a markdown link's takes escapes.
    if (node.name === 'URL') {
      const text = doc.sliceString(node.from, node.to)
      return node.parent?.name === 'Link' ? unescapeDestination(text) : text
    }
    // Anywhere else on a link: its label or punctuation.
    if (node.name === 'Link' || node.name === 'Autolink') {
      const url = node.getChild('URL')
      if (!url) return null
      const text = doc.sliceString(url.from, url.to)
      return node.name === 'Link' ? unescapeDestination(text) : text
    }
  }
  return null
}

const urlAt = (view: EditorView, pos: number): string | null =>
  destinationAt(syntaxTree(view.state), view.state.doc, pos)

/* Cmd-click (Ctrl-click off macOS) anywhere on a link — text or URL — opens
 * it: web links in the browser, file links in a tab or their own app.
 * Resolution and scheme validation happen in the main process. */
export function linkClickHandler(): Extension {
  return EditorView.domEventHandlers({
    mousedown: (event, view) => {
      if (!(event.metaKey || event.ctrlKey) || event.button !== 0) return false
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY })
      if (pos === null) return false
      const url = urlAt(view, pos)
      if (!url) return false
      openDocLink(url)
      event.preventDefault()
      return true
    }
  })
}
