import { useMemo, useState } from 'react'
import type { ChatChangeFile } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { InternalWindow } from '../../../workspace/window/InternalWindow'
import { ChangeDiffEditor } from '../../canvas/ChangeDiffEditor'

function planPatchFiles(patch: string): ChatChangeFile[] {
  return patch.replace(/\r\n/g, '\n').split(/(?=^diff --git )/m).filter((block) => block.trim()).map((block) => {
    const newPath = /^\+\+\+\s+(?:b\/)?(.+)$/m.exec(block)?.[1]?.trim()
    const oldPath = /^---\s+(?:a\/)?(.+)$/m.exec(block)?.[1]?.trim()
    const headerPath = /^diff --git a\/(\S+) b\/(\S+)$/m.exec(block)?.[2]
    const path = newPath && newPath !== '/dev/null' ? newPath : oldPath && oldPath !== '/dev/null' ? oldPath : headerPath || 'ficheiro'
    const additions = block.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++')).length
    const deletions = block.split('\n').filter((line) => line.startsWith('-') && !line.startsWith('---')).length
    return { path, additions, deletions, diff: block.endsWith('\n') ? block : `${block}\n` }
  })
}

export function PlanPatchDiff({ sessionId, patch }: { sessionId: string; patch: string }) {
  const [selected, setSelected] = useState<ChatChangeFile>()
  const files = useMemo(() => planPatchFiles(patch), [patch])
  if (!files.length) return <span className="plan-diff-empty">Sem diff legível.</span>
  return <><div className="plan-diff-files">{files.map((file) => <button type="button" key={file.path} className="plan-diff-file" onClick={() => setSelected(file)} title={`Comparar ${file.path}`}><span><Icon name="file" size={12}/><b>{file.path}</b></span><span className="plan-diff-stats"><em>+{file.additions}</em><i>−{file.deletions}</i><Icon name="chevron" size={10}/></span></button>)}</div>{selected && <InternalWindow title={`Diff de ${selected.path}`} onClose={() => setSelected(undefined)} layerClassName="diff-inspector-backdrop"><section className="diff-inspector" role="dialog" aria-modal="false" aria-label={`Diff de ${selected.path}`}><header><div><strong>{selected.path}</strong><span>+{selected.additions} −{selected.deletions}</span></div><button type="button" className="icon-button light" onClick={() => setSelected(undefined)} aria-label="Fechar diff"><Icon name="close" size={13}/></button></header><ChangeDiffEditor sessionId={sessionId} file={selected}/></section></InternalWindow>}</>
}

