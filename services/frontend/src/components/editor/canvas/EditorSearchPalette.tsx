import { useEffect, useMemo, useRef, useState } from 'react'
import { api, APIError } from '../../../lib/transport/http/api'
import { rankWorkspaceFiles } from '../../../lib/editor/runtime/editorSearch'
import type { FileEntry, WorkspaceSearchMatch } from '../../../types'
import { FileGlyph } from './FileGlyph'
import { EditorDialog } from '../dialogs'
import { Icon } from '../../presentation/chrome/Icon'

export type EditorSearchMode = 'files' | 'project'

type Props = {
  mode: EditorSearchMode
  sessionId: string
  files: FileEntry[]
  onClose: () => void
  onOpen: (path: string, line?: number, column?: number) => void
  loadingFiles?: boolean
  filesError?: string
  onRetryFiles?: () => void
}

export function EditorSearchPalette({ mode, sessionId, files, onClose, onOpen, loadingFiles = false, filesError = '', onRetryFiles }: Props) {
  const [query, setQuery] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [regex, setRegex] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [fuzzy, setFuzzy] = useState(false)
  const [matches, setMatches] = useState<WorkspaceSearchMatch[]>([])
  const [truncated, setTruncated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const requestNonce = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileMatches = useMemo(() => rankWorkspaceFiles(files, query), [files, query])
  const resultCount = mode === 'files' ? fileMatches.length : matches.length
  const pending = loading || (mode === 'files' && loadingFiles)
  const visibleError = mode === 'files' ? filesError : error

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => {
    setQuery('')
    setMatches([])
    setError('')
    setActiveIndex(0)
  }, [mode])

  useEffect(() => {
    if (mode !== 'project') return
    const trimmed = query.trim()
    const nonce = ++requestNonce.current
    if (!trimmed) {
      setMatches([])
      setTruncated(false)
      setError('')
      setLoading(false)
      return
    }
    setLoading(true)
    const timer = window.setTimeout(() => {
      void api.searchWorkspace(sessionId, {
        query: trimmed,
        case_sensitive: caseSensitive,
        regex,
        whole_word: wholeWord,
        fuzzy,
        limit: 300,
      }).then((result) => {
        if (requestNonce.current !== nonce) return
        setMatches(result.matches || [])
        setTruncated(Boolean(result.truncated))
        setError('')
        setActiveIndex(0)
      }).catch((cause) => {
        if (requestNonce.current !== nonce) return
        setMatches([])
        setTruncated(false)
        setError(messageOf(cause))
      }).finally(() => {
        if (requestNonce.current === nonce) setLoading(false)
      })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [caseSensitive, fuzzy, mode, query, regex, sessionId, wholeWord])

  function openActive() {
    if (mode === 'files') {
      const file = fileMatches[activeIndex]
      if (file) { onOpen(file.path); onClose() }
      return
    }
    const match = matches[activeIndex]
    if (match) { onOpen(match.path, match.line, match.column); onClose() }
  }

  return <EditorDialog search title={mode === 'files' ? 'Find file' : 'Search project'} label={mode === 'files' ? 'Localizar ficheiro' : 'Pesquisar em todo o projeto'} closeLabel="Fechar pesquisa" onClose={onClose}>
    <section className="flex min-h-0 max-h-[75vh] flex-col" onKeyDown={(event) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
      if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => Math.min(Math.max(0, resultCount - 1), index + 1)); return }
      if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => Math.max(0, index - 1)); return }
      if (event.key === 'Enter') { event.preventDefault(); openActive() }
    }}>
      <label className="!m-3 !flex !min-h-10 !items-center !gap-2 !rounded-lg !border !border-whx-border !bg-whx-control !px-3 !text-whx-soft">
        <Icon name="search" size={16}/>
        <input data-editor-autofocus className="!min-h-10 !min-w-0 !flex-1 !border-0 !bg-transparent !p-0 !text-whx-label !text-whx-text !outline-none" ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={mode === 'files' ? 'File name or path…' : 'Search text, symbol or expression…'} aria-label={mode === 'files' ? 'Nome do ficheiro' : 'Texto a pesquisar'}/>
        {pending ? <span className="size-3 animate-spin rounded-full border border-whx-border border-t-whx-primary" aria-label="A pesquisar"/> : query ? <button type="button" onClick={() => setQuery('')} className="grid size-7 shrink-0 place-items-center rounded-md border-0 bg-transparent text-whx-faint hover:bg-whx-hover hover:text-whx-text focus-visible:outline-whx-focus" aria-label="Limpar pesquisa"><Icon name="close" size={12}/></button> : null}
      </label>
      {mode === 'project' && <div className="flex flex-wrap gap-1 px-3 pb-3 [&>button]:!min-h-7 [&>button]:!rounded-md [&>button]:!border [&>button]:!border-whx-border-soft [&>button]:!bg-transparent [&>button]:!px-2 [&>button]:!text-whx-caption [&>button]:!text-whx-soft [&>button[aria-pressed=true]]:!bg-whx-selection" aria-label="Opções de pesquisa">
        <button type="button" aria-pressed={caseSensitive} onClick={() => setCaseSensitive((value) => !value)} title="Distinguir maiúsculas de minúsculas"><b>Aa</b> Match case</button>
        <button type="button" aria-pressed={wholeWord} onClick={() => setWholeWord((value) => !value)} title="Corresponder apenas à palavra inteira"><b>Ab</b> Whole word</button>
        <button type="button" aria-pressed={regex} onClick={() => { setRegex((value) => !value); setFuzzy(false) }} title="Interpretar caracteres especiais como expressão regular"><b>.*</b> Regex</button>
        <button type="button" aria-pressed={fuzzy} onClick={() => { setFuzzy((value) => !value); setRegex(false); setWholeWord(false) }} title="Aceitar pequenas diferenças de escrita"><b>≈</b> Fuzzy</button>
      </div>}
      <div className="min-h-24 max-h-[50vh] overflow-y-auto px-2 pb-2 [&_[role=option]]:!flex [&_[role=option]]:!min-h-12 [&_[role=option]]:!w-full [&_[role=option]]:!items-center [&_[role=option]]:!gap-3 [&_[role=option]]:!rounded-md [&_[role=option]]:!border-0 [&_[role=option]]:!px-3 [&_[role=option]]:!py-2 [&_[role=option]]:!text-left [&_[role=option]>span]:!grid [&_[role=option]>span]:!min-w-0 [&_strong]:!block [&_strong]:!truncate [&_strong]:!text-whx-label [&_strong]:!font-medium [&_small]:!block [&_small]:!truncate [&_small]:!text-whx-caption [&_small]:!text-whx-faint [&_em]:!ml-2 [&_em]:!text-whx-caption [&_em]:!not-italic" role="listbox" aria-label="Resultados">
        {mode === 'files' ? fileMatches.map((file, index) => <button type="button" role="option" aria-selected={index === activeIndex} className={index === activeIndex ? '!bg-whx-selection !text-whx-text' : '!bg-transparent !text-whx-soft hover:!bg-whx-hover'} key={file.path} onMouseEnter={() => setActiveIndex(index)} onClick={() => { onOpen(file.path); onClose() }}>
          <FileGlyph path={file.path} size={14}/><span><strong>{file.name}</strong><small>{file.path}</small></span>
        </button>) : matches.map((match, index) => <button type="button" role="option" aria-selected={index === activeIndex} className={index === activeIndex ? '!bg-whx-selection !text-whx-text' : '!bg-transparent !text-whx-soft hover:!bg-whx-hover'} key={`${match.path}:${match.line}:${match.column}:${index}`} onMouseEnter={() => setActiveIndex(index)} onClick={() => { onOpen(match.path, match.line, match.column); onClose() }}>
          <FileGlyph path={match.path} size={14}/><span><strong>{match.path}<em>{match.line}:{match.column}</em></strong><small>{match.preview || 'Linha sem pré-visualização'}</small></span>
        </button>)}
        {!pending && query && !visibleError && resultCount === 0 ? <div className="grid justify-items-center gap-2 p-6 text-whx-label text-whx-faint"><Icon name="search" size={18}/><strong>No results</strong><span>Try another term or matching option.</span></div> : null}
        {!query && mode === 'project' && <div className="p-5 text-center text-whx-label text-whx-faint"><span>Search is literal by default. Enable Regex to use an expression.</span></div>}
        {visibleError && <div className="m-2 flex items-center gap-2 rounded-md bg-whx-danger/10 p-3 text-whx-label text-whx-danger" role="alert"><Icon name="alert" size={14}/><span>{visibleError}</span>{mode === 'files' && onRetryFiles && <button type="button" onClick={onRetryFiles}>Tentar novamente</button>}</div>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-whx-border-soft bg-whx-side px-4 py-2 text-whx-caption text-whx-faint"><span>{resultCount} {resultCount === 1 ? 'result' : 'results'}{truncated ? ' · first 300' : ''}</span><span><kbd>↑</kbd><kbd>↓</kbd> navigate · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</span></footer>
    </section>
  </EditorDialog>
}

function messageOf(error: unknown) {
  if (error instanceof APIError || error instanceof Error) return error.message
  return 'Não foi possível pesquisar o projeto.'
}
