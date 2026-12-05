import { useEffect, useState } from 'react'
import type * as Monaco from 'monaco-editor'
import { createModelAccess } from './models/access'
import { configureMonacoThemes } from './theme/monacoThemes'

export { activeMonacoTheme } from './theme/monacoThemes'

declare const __MONACO_BASE_URL__: string

type AMDRequire = {
  (dependencies: string[], onLoad: () => void, onError: (error: unknown) => void): void
  config: (options: { paths: { vs: string } }) => void
}

type MonacoScope = {
  monaco?: typeof Monaco
  require?: AMDRequire
}

let loadPromise: Promise<typeof Monaco> | undefined
let configured = false

export let monaco: typeof Monaco

export function loadMonaco(): Promise<typeof Monaco> {
  if (monaco) return Promise.resolve(monaco)
  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve, reject) => {
    const scope = globalThis as unknown as MonacoScope
    const startEditor = () => {
      if (!scope.require) {
        reject(new Error('Monaco AMD loader did not initialize'))
        return
      }
      scope.require.config({ paths: { vs: __MONACO_BASE_URL__ } })
      scope.require(
        ['vs/editor/editor.main'],
        () => {
          if (!scope.monaco) {
            reject(new Error('Monaco editor runtime did not initialize'))
            return
          }
          monaco = scope.monaco
          resolve(monaco)
        },
        reject,
      )
    }

    if (scope.require) {
      startEditor()
      return
    }
    const script = document.createElement('script')
    script.src = `${__MONACO_BASE_URL__}/loader.js`
    script.dataset.wharnexMonacoLoader = 'true'
    script.addEventListener('load', startEditor, { once: true })
    script.addEventListener('error', () => reject(new Error('Unable to load the local Monaco runtime')), { once: true })
    document.head.append(script)
  })

  return loadPromise
}

// Every surface that touches `monaco` must gate on this first. Startup no
// longer blocks on the runtime, and the editor workspace is not the only way
// in: a Git diff opened from the explorer, a file preview or the conflict
// resolver can each be the first thing that needs Monaco. Gating here rather
// than at each of those call sites means a new entry point cannot reintroduce
// the crash of dereferencing an unloaded runtime.
export function useMonacoRuntime() {
  const [ready, setReady] = useState(() => Boolean(monaco))

  useEffect(() => {
    if (ready) return
    let cancelled = false
    void loadMonaco().then(() => { if (!cancelled) setReady(true) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [ready])

  return ready
}

export function configureMonaco() {
  if (configured) return
  configured = true
  monaco.typescript.typescriptDefaults.setEagerModelSync(true)
  monaco.typescript.javascriptDefaults.setEagerModelSync(true)
  monaco.languages.register({ id: 'dotenv' })
  monaco.languages.setMonarchTokensProvider('dotenv', {
    tokenizer: {
      root: [
        [/^\s*#.*$/, 'comment'],
        [/^\s*(?:export\s+)?[A-Za-z_][A-Za-z0-9_]*(?=\s*=)/, 'variable'],
        [/=/, 'delimiter'],
        [/#.*$/, 'comment'],
        [/"(?:[^"\\]|\\.)*"/, 'string'],
        [/'(?:[^'\\]|\\.)*'/, 'string'],
        [/\b(?:true|false|null)\b/i, 'keyword'],
        [/\b\d+(?:\.\d+)?\b/, 'number'],
      ],
    },
  })
  monaco.languages.register({ id: 'makefile' })
  monaco.languages.setLanguageConfiguration('makefile', {
    comments: { lineComment: '#' },
    brackets: [['(', ')'], ['{', '}']],
    autoClosingPairs: [
      { open: '(', close: ')' },
      { open: '{', close: '}' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  })
  monaco.languages.setMonarchTokensProvider('makefile', {
    tokenizer: {
      root: [
        [/^\s*#.*$/, 'comment'],
        [/^\t[@+-]?/, 'keyword'],
        [/\$\([^)]+\)|\$\{[^}]+\}/, 'variable'],
        [/\$\$[@%<?^+*|]/, 'variable.predefined'],
        [/\b(?:include|-include|sinclude|define|endef|ifdef|ifndef|ifeq|ifneq|else|endif|override|export|unexport|private|vpath)\b/, 'keyword'],
        [/^[A-Za-z0-9_][A-Za-z0-9_.%/@+-]*(?=\s*::?(?!=))/, 'type.identifier'],
        [/^[A-Za-z_][A-Za-z0-9_]*(?=\s*(?:[:+?]?=))/, 'variable'],
        [/"(?:[^"\\]|\\.)*"/, 'string'],
        [/'(?:[^'\\]|\\.)*'/, 'string'],
        [/#.*$/, 'comment'],
        [/\b\d+(?:\.\d+)?\b/, 'number'],
        [/::?|[:+?]?=/, 'delimiter'],
      ],
    },
  })
  for (const language of ['javascript', 'typescript']) {
    monaco.languages.registerCompletionItemProvider(language, {
      triggerCharacters: ['<', ' ', '.', '('],
      provideCompletionItems(model, position) {
        const prefix = model.getValueInRange(new monaco.Range(1, 1, position.lineNumber, position.column)).slice(-12_000)
        const match = prefix.match(/\b(html|sql|css|graphql)\s*`[^`]*$/i)
        if (!match) return { suggestions: [] }
        const word = model.getWordUntilPosition(position)
        const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)
        return { suggestions: embeddedSuggestions(match[1].toLowerCase(), range) }
      },
    })
  }
  configureMonacoThemes(monaco)
}

const modelAccess = createModelAccess(() => monaco)
export const editorModelURI = modelAccess.uri
export const disposeEditorModel = modelAccess.dispose


function embeddedSuggestions(tag: string, range: Monaco.IRange): Monaco.languages.CompletionItem[] {
  const snippet = (label: string, insertText: string, detail: string): Monaco.languages.CompletionItem => ({
    label,
    kind: monaco.languages.CompletionItemKind.Snippet,
    insertText,
    insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
    range,
    detail,
  })
  if (tag === 'html') return [
    snippet('div', '<div class="${1:class}">\n\t${0}\n</div>', 'HTML incorporado'),
    snippet('section', '<section>\n\t${0}\n</section>', 'HTML incorporado'),
    snippet('button', '<button type="${1:button}">${0}</button>', 'HTML incorporado'),
    snippet('input', '<input type="${1:text}" name="${2:name}" />', 'HTML incorporado'),
    snippet('a', '<a href="${1:#}">${0}</a>', 'HTML incorporado'),
  ]
  if (tag === 'sql') return [
    snippet('SELECT', 'SELECT ${1:*}\nFROM ${2:table}\nWHERE ${0:condition};', 'SQL incorporado'),
    snippet('JOIN', 'JOIN ${1:table} ON ${2:left_id} = ${3:right_id}', 'SQL incorporado'),
    snippet('INSERT', 'INSERT INTO ${1:table} (${2:columns})\nVALUES (${0:values});', 'SQL incorporado'),
    snippet('UPDATE', 'UPDATE ${1:table}\nSET ${2:column} = ${3:value}\nWHERE ${0:condition};', 'SQL incorporado'),
  ]
  if (tag === 'css') return [
    snippet('display flex', 'display: flex;\n${0}', 'CSS incorporado'),
    snippet('display grid', 'display: grid;\ngrid-template-columns: ${1:repeat(2, 1fr)};\n${0}', 'CSS incorporado'),
    snippet('media', '@media (${1:max-width: 768px}) {\n\t${0}\n}', 'CSS incorporado'),
  ]
  if (tag === 'graphql') return [
    snippet('query', 'query ${1:Name}(${2:$id: ID!}) {\n\t${3:node}(id: $id) {\n\t\t${0:id}\n\t}\n}', 'GraphQL incorporado'),
    snippet('mutation', 'mutation ${1:Name} {\n\t${0}\n}', 'GraphQL incorporado'),
    snippet('fragment', 'fragment ${1:Name} on ${2:Type} {\n\t${0}\n}', 'GraphQL incorporado'),
  ]
  return []
}
