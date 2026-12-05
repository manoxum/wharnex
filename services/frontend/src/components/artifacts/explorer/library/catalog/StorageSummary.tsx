import type { BackendStorageUsage } from '../../../../../types'
import { Icon } from '../../../../presentation/chrome/Icon'
import { formatBytes } from '../artifactPresentation'

const categories = [
  { key: 'artifact_bytes', label: 'Artefactos', color: 'bg-whx-accent', icon: 'package' },
  { key: 'archive_bytes', label: 'Arquivo', color: 'bg-whx-primary', icon: 'archive' },
  { key: 'context_bytes', label: 'Contexto', color: 'bg-whx-success', icon: 'knowledge' },
  { key: 'sandbox_bytes', label: 'Sandboxes', color: 'bg-whx-running' },
  { key: 'state_bytes', label: 'Estado local', color: 'bg-whx-warning' },
  { key: 'orphan_bytes', label: 'Órfãos', color: 'bg-whx-faint' },
] as const

function storageBreakdown(storage?: BackendStorageUsage) {
  if (!storage || !Number.isFinite(storage.total_bytes) || storage.total_bytes <= 0) return undefined
  const measured = categories.map((category) => ({ ...category, bytes: storage[category.key] }))
  if (measured.some(({ bytes }) => !Number.isFinite(bytes) || bytes < 0)) return undefined
  if (measured.reduce((sum, { bytes }) => sum + bytes, 0) !== storage.total_bytes) return undefined
  return measured.filter(({ bytes }) => bytes > 0)
}

export function StorageSummary({ storage }: { storage?: BackendStorageUsage }) {
  const usage = storageBreakdown(storage)
  const metric = (value?: number) => typeof value === 'number' ? formatBytes(value) : '—'
  return <section className="grid gap-2 border-b border-whx-border-soft px-3 py-2" aria-label="Resumo de ocupação em disco">
    <dl aria-label="Utilização medida" className="m-0 flex flex-wrap items-baseline gap-x-6 gap-y-1">{[
      { label: 'Total', value: metric(storage?.total_bytes), icon: 'database' as const },
      ...categories.slice(0, 3).map((category) => ({ label: category.label, value: metric(storage?.[category.key]), icon: 'icon' in category ? category.icon : undefined })),
    ].map(item => <div key={item.label} className="flex items-baseline gap-2"><dt className="inline-flex items-center gap-1.5 text-whx-caption text-whx-faint">{item.icon && <Icon name={item.icon} size={12}/>}<span>{item.label}</span></dt><dd className="m-0 font-mono text-whx-label font-medium tabular-nums text-whx-text">{item.value}</dd></div>)}</dl>
    {usage && <div className="grid gap-1.5">
      <div className="flex h-1 overflow-hidden rounded-full bg-whx-muted" aria-hidden="true">
        {usage.map((part) => <span key={part.key} className={part.color} style={{ flexGrow: part.bytes }}/>)}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-whx-caption text-whx-faint" aria-label="Distribuição do armazenamento utilizado">
        {usage.map((part) => <li key={part.key} className="inline-flex items-center gap-1.5"><i className={`size-2 rounded-sm ${part.color}`} aria-hidden="true"/>{part.label} · {formatBytes(part.bytes)}</li>)}
      </ul>
    </div>}
  </section>
}
