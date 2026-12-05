import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Menu styling is owned by its component; the library must not flatten Git chrome.
describe('Git menu ownership', () => {
  it('keeps unrelated library styling from overriding branch overlays', () => {
    const library = readFileSync('src/styles/domains/artifacts/library-toolbar.css', 'utf8')
    expect(library).not.toContain('.project-git-menu')
    expect(library).not.toContain('.project-git-branch-menu')
  })
})
