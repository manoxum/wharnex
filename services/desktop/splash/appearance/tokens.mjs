import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = resolve(import.meta.dirname, '../../../frontend/src/styles/theme/palettes')
const files = ['base/base.css', 'ide/ide-registry.css', 'ide/native-wharnex.css', 'ide/workbench-surfaces.css', 'ide/accent-tokens.css']

/** Reuse canonical theme variables without importing application layout or requiring a build. */
export function startupThemeTokens({ directory = source, bundled = resolve(import.meta.dirname, 'theme-tokens.css') } = {}) {
  try { return readFileSync(bundled, 'utf8') } catch { /* Source checkout uses the canonical sheets directly. */ }
  return files.map(file => {
    let css
    try { css = readFileSync(resolve(directory, file), 'utf8') } catch { return '' }
    return Array.from(css.matchAll(/(:root[^{}]*)\{([^{}]*)\}/g), ([, selectors, body]) => {
      const tokens = body.match(/--[\w-]+\s*:[^;{}]+;/g) || []
      return tokens.length ? `${selectors}{${tokens.join('')}}` : ''
    }).join('\n')
  }).join('\n')
}
