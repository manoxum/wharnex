import { useEffect, useState } from 'react'
import { api } from '../../../../lib/transport/http/api'
import { editorHistoryApi, type EditorVersion } from '../../../../lib/transport/http/editor-history'
import type { DiffDocument } from '../../../../lib/editor/runtime/unifiedDiff'
import { Button, Select } from '../../../presentation/workbench'
import { EditorDialog } from '../../dialogs'
import { ChangeDiffEditor } from '../ChangeDiffEditor'

const dateTime = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 })

export function LocalHistoryDialog({ sessionId, path, onClose }: { sessionId: string; path: string; onClose: () => void }) {
  return <EditorDialog wide title="Histórico local" path={path} closeLabel="Fechar histórico local" onClose={onClose}>
    <LocalHistory key={`${sessionId}:${path}`} sessionId={sessionId} path={path}/>
  </EditorDialog>
}

function LocalHistory({ sessionId, path }: { sessionId: string; path: string }) {
  const [versions, setVersions] = useState<EditorVersion[]>()
  const [next, setNext] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [before, setBefore] = useState('')
  const [after, setAfter] = useState('current')
  const [comparison, setComparison] = useState<{ before: string; after: string; document: DiffDocument }>()
  const [comparisonError, setComparisonError] = useState<{ before: string; after: string; message: string }>()

  useEffect(() => {
    let alive = true
    void editorHistoryApi.list(sessionId, path).then((page) => {
      if (!alive) return
      setVersions(page.versions)
      setNext(page.next || '')
      setBefore(page.versions[1]?.id || page.versions[0]?.id || '')
    }).catch((cause: unknown) => { if (alive) setError(messageOf(cause)) })
    return () => { alive = false }
  }, [sessionId, path])

  useEffect(() => {
    if (!before) return
    let alive = true
    const modified = after === 'current' ? api.readFile(sessionId, path) : editorHistoryApi.read(sessionId, path, after)
    void Promise.all([editorHistoryApi.read(sessionId, path, before), modified]).then(([original, updated]) => {
      if (alive) setComparison({
        before, after,
        document: { original: original.content, modified: updated.content, complete: true, created: false, deleted: false },
      })
    }).catch((cause: unknown) => {
      if (alive) setComparisonError({ before, after, message: messageOf(cause) })
    })
    return () => { alive = false }
  }, [after, before, path, sessionId])

  async function loadMore() {
    setLoadingMore(true)
    setError('')
    try {
      const page = await editorHistoryApi.list(sessionId, path, next)
      setVersions((current) => [...(current ?? []), ...page.versions])
      setNext(page.next || '')
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      setLoadingMore(false)
    }
  }

  const activeComparison = comparison?.before === before && comparison.after === after ? comparison.document : undefined
  const activeError = comparisonError?.before === before && comparisonError.after === after ? comparisonError.message : undefined
  const options = versions?.map((version) => <option key={version.id} value={version.id}>{dateTime.format(new Date(version.saved_at))}</option>)

  return <div className="flex min-h-0 flex-1 flex-col">
    {versions?.length ? <>
      <div className="flex flex-wrap items-end gap-3 border-b border-whx-border-soft px-4 py-3 text-whx-label">
        <label className="grid min-w-40 flex-1 gap-1">Versão anterior
          <Select value={before} onChange={(event) => setBefore(event.target.value)}>{options}</Select>
        </label>
        <label className="grid min-w-40 flex-1 gap-1">Comparar com
          <Select value={after} onChange={(event) => setAfter(event.target.value)}><option value="current">Ficheiro guardado em disco</option>{options}</Select>
        </label>
        {next && <Button disabled={loadingMore} onClick={() => void loadMore()}>Carregar versões anteriores</Button>}
      </div>
      {activeComparison ? <ChangeDiffEditor path={path} document={activeComparison} afterLabel={after === 'current' ? 'Guardado em disco' : 'Versão selecionada'}/>
        : !activeError && <p role="status" className="p-4 text-whx-caption text-whx-faint">A carregar comparação…</p>}
    </> : !error && <p role="status" className="p-4 text-whx-caption text-whx-faint">{versions ? 'Ainda não há versões. O histórico começa ao guardar o ficheiro.' : 'A carregar histórico…'}</p>}
    {(error || activeError) && <p role="alert" className="p-4 text-whx-label text-whx-danger">{error || activeError}</p>}
  </div>
}

function messageOf(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Não foi possível carregar o histórico local.'
}
