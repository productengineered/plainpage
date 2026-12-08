import { afterEach, describe, expect, it, vi } from 'vitest'
import { openDocLink, setLinkSource } from './doc-links'

describe('openDocLink', () => {
  const openExternal = vi.fn()
  ;(globalThis as unknown as { window: unknown }).window = { foolscap: { openExternal } }

  afterEach(() => {
    openExternal.mockClear()
    setLinkSource(() => null)
  })

  it('sends the displayed document with the href', () => {
    setLinkSource(() => 7)
    openDocLink('notes.md')
    expect(openExternal).toHaveBeenCalledWith('notes.md', 7)
  })

  it('sends no document when nothing is displayed', () => {
    openDocLink('https://example.com')
    expect(openExternal).toHaveBeenCalledWith('https://example.com', undefined)
  })
})
