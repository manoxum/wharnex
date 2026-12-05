import { Icon } from '../../../presentation/chrome/Icon'
import { Button, IconButton } from '../../../presentation/workbench'
import { formatAttachmentBytes } from './attachmentModel'
import type { AttachmentSelection } from './useAttachmentSelection'
export function AttachmentSummary({ selection, rulesOpen, rulesId, onRules }: { selection: AttachmentSelection; rulesOpen: boolean; rulesId: string; onRules: () => void }) {
  const { selected, inspection, loading, remove, refresh } = selection
  if (!selected) return null
  const source = inspection?.root || (selected.kind === 'ref' ? `@ref ${selected.project}${selected.path ? `/${selected.path}` : ''}` : selected.path)
  return <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-whx-border-soft px-4 py-3">
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-whx-primary-soft text-whx-primary"><Icon name={selected.kind === 'ref' ? 'workspace' : 'folder'} size={17}/></span>
    <div className="grid min-w-0 flex-1 basis-40 gap-1"><code className="truncate text-whx-caption text-whx-text" title={source}>{source}</code><span role="status" className="text-whx-caption tabular-nums text-whx-faint">{loading ? 'Inspecting source…' : inspection ? `${inspection.included_files.toLocaleString()} included · ${formatAttachmentBytes(inspection.included_bytes)} · ${inspection.excluded_items.toLocaleString()} excluded` : 'Inspection unavailable'}</span></div>
    {inspection?.kind === 'directory' && <Button icon="settings" aria-expanded={rulesOpen} aria-controls={rulesId} onClick={onRules} className={rulesOpen ? '!border-whx-primary !bg-whx-primary-soft !text-whx-primary' : ''}>Rules</Button>}
    <IconButton icon="refresh" label="Refresh attachment" disabled={loading} onClick={refresh}/>
    <IconButton icon="trash" label={`Remover o anexo ${selected.path}`} title="Remove attachment" onClick={remove}/>
  </div>
}
