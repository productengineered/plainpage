/* Every link click in the renderer goes through here, tagged with the
 * document on screen. Main resolves a relative link against that
 * document's file, not the active tab, which during an open is the new,
 * still-pathless tab (src/main/ipc.ts). main.ts registers the getter. */

let displayed: () => number | null = () => null

export function setLinkSource(current: () => number | null): void {
  displayed = current
}

export function openDocLink(href: string): void {
  window.foolscap.openExternal(href, displayed() ?? undefined)
}
