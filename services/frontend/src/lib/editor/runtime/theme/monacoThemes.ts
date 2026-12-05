import type * as Monaco from 'monaco-editor'
import { workbenchPalette } from '../../../workspace/preferences'
let configuredMonaco: typeof Monaco | undefined

export function configureMonacoThemes(monaco: typeof Monaco) {
  configuredMonaco = monaco
  monaco.editor.defineTheme('wharnex-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [{token:'comment',foreground:'7D919B'},{token:'keyword',foreground:'C5A6EF'},{token:'string',foreground:'9CCB9F'},{token:'number',foreground:'E3BC88'},{token:'type.identifier',foreground:'79C6D0'}],
    colors: {
      'editor.background': '#111C24',
      'editor.foreground': '#DAE5E8',
      'editorLineNumber.foreground': '#8795AA',
      'editorLineNumber.activeForeground': '#C3CDDD',
      'editorCursor.foreground': '#AABFFF',
      'editor.lineHighlightBackground': '#172832',
      'editor.selectionBackground': '#234A4A',
      'editor.inactiveSelectionBackground': '#282D41',
      'editorIndentGuide.background1': '#252E3B',
      'editorIndentGuide.activeBackground1': '#43516A',
      'editorBracketMatch.background': '#242B35',
      'editorBracketMatch.border': '#687DA3',
      'editorGutter.background': '#111C24',
      'minimap.background': '#111C24',
      'minimapSlider.background': '#73829C45',
      'minimapSlider.hoverBackground': '#A5B1C666',
      'scrollbarSlider.background': '#73829C45',
      'scrollbarSlider.hoverBackground': '#A5B1C666',
    },
  })
  monaco.editor.defineTheme('wharnex-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#f7f8f4',
      'editor.foreground': '#252a22',
      'editorLineNumber.foreground': '#9aa196',
      'editorLineNumber.activeForeground': '#4a5347',
      'editorCursor.foreground': '#527c20',
      'editor.selectionBackground': '#d9e8c8',
      'editor.inactiveSelectionBackground': '#e7edde',
      'editorIndentGuide.background1': '#e0e4db',
      'editorIndentGuide.activeBackground1': '#9aa88f',
      'editorBracketMatch.background': '#e2ecd7',
      'editorBracketMatch.border': '#6f963c',
      'editorGutter.background': '#f7f8f4',
      'minimap.background': '#f1f3ed',
      'scrollbarSlider.background': '#7b857833',
      'scrollbarSlider.hoverBackground': '#626d5f55',
    },
  })
  defineWorkbenchTheme(monaco, 'wharnex-jetbrains-darcula', 'vs-dark', '#1e1f22', '#bcbec4', '#2b2d30', '#3574f0')
  defineWorkbenchTheme(monaco, 'wharnex-jetbrains-light', 'vs', '#ffffff', '#1f2329', '#f2f3f5', '#3574f0')
  defineWorkbenchTheme(monaco, 'wharnex-vscode-dark', 'vs-dark', '#1e1e1e', '#d4d4d4', '#252526', '#007acc')
  defineWorkbenchTheme(monaco, 'wharnex-vscode-light', 'vs', '#ffffff', '#333333', '#f3f3f3', '#007acc')
}

export function activeMonacoTheme() {
  const root = document.documentElement
  const scheme = root.dataset.contentScheme
  if (scheme === 'high-contrast') return 'hc-black'
  const palette = workbenchPalette()
  if (configuredMonaco && palette && scheme !== 'high-contrast') {
    defineWorkbenchTheme(configuredMonaco, 'wharnex-workbench', scheme === 'light' ? 'vs' : 'vs-dark', palette.background, palette.foreground, palette.surface, palette.accent)
    return 'wharnex-workbench'
  }
  if (root.dataset.contentSchemePreference === 'follow-ui') {
    if (root.dataset.uiTheme === 'original') return scheme === 'light' ? 'wharnex-light' : 'wharnex-dark'
    if (root.dataset.uiTheme === 'jetbrains-darcula') return 'wharnex-jetbrains-darcula'
    if (root.dataset.uiTheme === 'jetbrains-light') return 'wharnex-jetbrains-light'
    if (root.dataset.uiTheme === 'vscode-dark') return 'wharnex-vscode-dark'
    if (root.dataset.uiTheme === 'vscode-light') return 'wharnex-vscode-light'
  }
  return scheme === 'dark' || (!scheme && root.dataset.theme === 'dark') ? 'wharnex-dark' : 'wharnex-light'
}

function defineWorkbenchTheme(monaco: typeof Monaco, name: string, base: 'vs' | 'vs-dark', background: string, foreground: string, chrome: string, accent: string) {
  monaco.editor.defineTheme(name, {
    base,
    inherit: true,
    rules: [
      { token: 'variable', foreground: base === 'vs-dark' ? 'C77DBB' : '7A3E9D' },
      { token: 'delimiter', foreground: base === 'vs-dark' ? 'A7A7A7' : '666666' },
    ],
    colors: {
      'editor.background': background,
      'editor.foreground': foreground,
      'editorGutter.background': background,
      'editor.lineHighlightBackground': chrome,
      'editor.selectionBackground': `${accent}55`,
      'editor.inactiveSelectionBackground': `${accent}28`,
      'editorCursor.foreground': accent,
      'editorLineNumber.activeForeground': foreground,
      'editorLineNumber.foreground': base === 'vs-dark' ? '#73848E' : '#89949D',
      'editorIndentGuide.background1': base === 'vs-dark' ? '#263640' : '#E8ECEF',
      'editorIndentGuide.activeBackground1': base === 'vs-dark' ? '#4A626C' : '#B9C9D0',
      'focusBorder': accent,
      'minimap.background': background,
    },
  })
}
