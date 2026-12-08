import { useEffect, useMemo, useRef, useState } from 'react'
import { api, APIError } from '../../../lib/transport/http/api'
import { rankWorkspaceFiles } from '../../../lib/editor/runtime/editorSearch'
import type { FileEntry, WorkspaceSearchMatch } from '../../../types'
import { FileGlyph } from './FileGlyph'
import { EditorDialog } from '../dialogs'
import { ReplaceControls } from './search/ReplaceControls'
import { Icon } from '../../presentation/chrome/Icon'
import { SearchControls } from './search/SearchControls'

export type EditorSearchMode = 'files' | 'project'

type Props = {
  mode: EditorSearchMode
  initialQuery?: string
  onReplace?: (matches: WorkspaceSearchMatch[], replacement: string) => Promise<{ replaced: number; failures: string[] }>
  sessionId: string
  files: FileEntry[]
  onClose: () => void
  onOpen: (path: string, line?: number, column?: number) => void
  loadingFiles?: boolean
  filesError?: string
  onRetryFiles?: () => void
}

export function EditorSearchPalette({ mode, initialQuery = '', onReplace, sessionId, files, onClose, onOpen, loadingFiles = false, filesError = '', onRetryFiles }: Props) {
  const [query, setQuery] = useState(initialQuery.replace(/\r\n|\r|\n/g, '\n'))
  const [showReplace, setShowReplace] = useState(false)
  const [replacement, setReplacement] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [replaceResult, setReplaceResult] = useState<{ replaced: number; failures: string[] }>()
  const [refresh, setRefresh] = useState(0)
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
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  const fileMatches = useMemo(() => rankWorkspaceFiles(files, query), [files, query])
  const resultCount = mode === 'files' ? fileMatches.length : matches.length
  const pending = loading || (mode === 'files' && loadingFiles)
  const visibleError = mode === 'files' ? filesError : error

  useEffect(() => { inputRef.current?.focus(); inputRef.current?.select() }, [])
  useEffect(() => { setConfirmation(false) }, [activeIndex, matches, query, replacement])

  useEffect(() => {
    if (mode !== 'project') return
    const nonce = ++requestNonce.current
    setMatches([])
    setTruncated(false)
    setError('')
    if (!query) {
      setLoading(false)
      return
    }
    setLoading(true)
    const timer = window.setTimeout(() => {
      void api.searchWorkspace(sessionId, {
        query,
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
    return () => { ++requestNonce.current; window.clearTimeout(timer) }
  }, [caseSensitive, fuzzy, mode, query, refresh, regex, sessionId, wholeWord])

  const canReplace = Boolean(!pending && !replacing && !fuzzy && matches[activeIndex]?.sha256)
  async function applyReplacement(all: boolean) {
    if (!onReplace || !canReplace || (all && truncated)) return
    if (all && !confirmation) { setConfirmation(true); return }
    setConfirmation(false)
    setReplacing(true)
    try {
      setReplaceResult(await onReplace(all ? matches : [matches[activeIndex]], replacement))
      setRefresh((value) => value + 1)
    } catch (cause) {
      setReplaceResult({ replaced: 0, failures: [messageOf(cause)] })
    } finally {
      setReplacing(false)
    }
  }

  function openActive() {
    if (mode === 'files') {
      const file = fileMatches[activeIndex]
      if (file) { onOpen(file.path); onClose() }
      return
    }
    const match = matches[activeIndex]
    if (match) { onOpen(match.path, match.line, match.column); onClose() }
  }

  return <EditorDialog search={mode === 'project' ? 'project' : true} title={mode === 'files' ? 'Find file' : 'Pesquisar no projeto'} label={mode === 'files' ? 'Localizar ficheiro' : 'Pesquisar em todo o projeto'} closeLabel="Fechar pesquisa" onClose={() => { if (!replacing) onClose() }}>
    <section className="flex min-h-0 max-h-[75vh] flex-col" onKeyDown={(event) => {
      if (event.key === 'Escape') { event.preventDefault(); if (!replacing) onClose(); return }
      if (replacing || event.nativeEvent.isComposing || event.target !== inputRef.current) return
      if (event.shiftKey && event.key === 'Enter' && mode === 'project') return
      if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => Math.min(Math.max(0, resultCount - 1), index + 1)); return }
      if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => Math.max(0, index - 1)); return }
      if (event.key === 'Enter') { event.preventDefault(); openActive() }
    }}>
      <SearchControls project={mode === 'project'} query={query} onQuery={(value) => { setQuery(value); setActiveIndex(0) }}
        busy={replacing} pending={pending} inputRef={inputRef} replaceOpen={showReplace}
        toggleReplace={mode === 'project' && onReplace ? () => { setShowReplace(!showReplace); setConfirmation(false) } : undefined}
        filters={[
          { label: 'Distinguir maiúsculas de minúsculas', mark: 'Aa', active: caseSensitive, toggle: () => setCaseSensitive(!caseSensitive) },
          { label: 'Palavra inteira', mark: 'Ab', active: wholeWord, toggle: () => { setWholeWord(!wholeWord); setFuzzy(false) } },
          { label: 'Expressão regular', mark: '.*', active: regex, toggle: () => { setRegex(!regex); setFuzzy(false) } },
          { label: 'Busca aproximada', mark: '≈', active: fuzzy, toggle: () => { setFuzzy(!fuzzy); setRegex(false); setWholeWord(false) } },
        ]}>
        {showReplace && <ReplaceControls value={replacement} onChange={setReplacement} onReplace={(all) => void applyReplacement(all)}
          confirmation={confirmation} busy={replacing} canReplace={canReplace} canReplaceAll={canReplace && !truncated} count={matches.length}/>}
      </SearchControls>
      {showReplace && (fuzzy || truncated) && <p className="px-3 pb-2 text-whx-caption text-whx-faint">{fuzzy ? 'Desative a busca aproximada para substituir.' : 'Refine a pesquisa para substituir todos os resultados.'}</p>}
      {replaceResult && <div className="max-h-24 overflow-auto px-3 pb-2 text-whx-caption" role="status">
        {replaceResult.replaced} {replaceResult.replaced === 1 ? 'substituição concluída' : 'substituições concluídas'}
        {replaceResult.failures.map((failure) => <p key={failure} className="text-whx-danger">{failure}</p>)}
      </div>}
      <div className="min-h-0 max-h-[46vh] overflow-y-auto px-1.5 pb-1.5 empty:hidden [&_[role=option]]:!flex [&_[role=option]]:!min-h-9 [&_[role=option]]:!w-full [&_[role=option]]:!items-center [&_[role=option]]:!gap-2 [&_[role=option]]:!rounded-md [&_[role=option]]:!border-0 [&_[role=option]]:!px-2 [&_[role=option]]:!py-1 [&_[role=option]]:!text-left [&_[role=option]>span]:!grid [&_[role=option]>span]:!min-w-0 [&_strong]:!block [&_strong]:!truncate [&_strong]:!text-whx-label [&_strong]:!font-medium [&_small]:!block [&_small]:!truncate [&_small]:!text-whx-caption [&_small]:!text-whx-faint [&_em]:!ml-2 [&_em]:!text-whx-caption [&_em]:!not-italic" role="listbox" aria-label="Resultados">
        {mode === 'files' ? fileMatches.map((file, index) => <button type="button" role="option" disabled={replacing} aria-selected={index === activeIndex} className={index === activeIndex ? '!bg-whx-selection !text-whx-text' : '!bg-transparent !text-whx-soft hover:!bg-whx-hover'} key={file.path} onMouseEnter={() => setActiveIndex(index)} onClick={() => { onOpen(file.path); onClose() }}>
          <FileGlyph path={file.path} size={14}/><span><strong>{file.name}</strong><small>{file.path}</small></span>
        </button>) : matches.map((match, index) => <button type="button" role="option" disabled={replacing} aria-selected={index === activeIndex} className={index === activeIndex ? '!bg-whx-selection !text-whx-text' : '!bg-transparent !text-whx-soft hover:!bg-whx-hover'} key={`${match.path}:${match.line}:${match.column}:${index}`} onClick={() => {
          if (showReplace) { setActiveIndex(index); return }
          onOpen(match.path, match.line, match.column); onClose()
        }}>
          <FileGlyph path={match.path} size={14}/><span><strong>{match.path}<em>{match.line}:{match.column}</em></strong><small>{match.preview || 'Linha sem pré-visualização'}</small></span>
        </button>)}
        {!pending && query && !visibleError && resultCount === 0 ? <div className="flex items-center gap-2 px-2 py-2 text-whx-label text-whx-faint"><Icon name="search" size={13}/><strong>Nenhum resultado</strong></div> : null}
        {visibleError && <div className="m-2 flex items-center gap-2 rounded-md bg-whx-danger/10 p-3 text-whx-label text-whx-danger" role="alert"><Icon name="alert" size={14}/><span>{visibleError}</span>{mode === 'files' && onRetryFiles && <button type="button" onClick={onRetryFiles}>Tentar novamente</button>}</div>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-whx-border-soft bg-whx-side px-2.5 py-1 text-[11px] text-whx-faint"><span>{resultCount} {resultCount === 1 ? 'resultado' : 'resultados'}{truncated ? ' · primeiros 300' : ''}</span><span><kbd>↑</kbd><kbd>↓</kbd> navegar · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> fechar</span></footer>
    </section>
  </EditorDialog>
}

function messageOf(error: unknown) {
  if (error instanceof APIError || error instanceof Error) return error.message
  return 'Não foi possível pesquisar o projeto.'
}
