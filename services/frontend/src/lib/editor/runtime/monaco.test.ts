import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Monaco build surface', () => {
  it('loads the precompiled local runtime instead of bundling Monaco sources', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/lib/editor/runtime/monaco.ts'), 'utf8')

    const themes = readFileSync(resolve(process.cwd(), 'src/lib/editor/runtime/theme/monacoThemes.ts'), 'utf8')

    expect(source.match(/import \* as monaco from ['"]monaco-editor['"]/)).toBeNull()
    expect(source).not.toContain('?worker')
    expect(source).toContain("['vs/editor/editor.main']")
    expect(themes).toContain("defineTheme('wharnex-light'")
    expect(themes).toContain("defineTheme('wharnex-dark'")
    expect(source).toContain("languages.register({ id: 'dotenv' })")
    expect(source).toContain("languages.register({ id: 'makefile' })")
    expect(source).toContain("setMonarchTokensProvider('makefile'")
    expect(themes).toContain("defineWorkbenchTheme(monaco, 'wharnex-jetbrains-darcula'")
    expect(themes).toContain("defineWorkbenchTheme(monaco, 'wharnex-vscode-dark'")

    const viteConfig = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8')
      + readFileSync(resolve(process.cwd(), 'tooling/monaco/runtimePlugin.ts'), 'utf8')
    expect(viteConfig).toContain('monaco-editor/min/vs')
    expect(viteConfig).toContain("resolve(outputDirectory, 'monaco/vs')")
  })
})
