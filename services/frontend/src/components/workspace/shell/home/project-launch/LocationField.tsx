import { Icon } from '../../../../presentation/chrome/Icon'
import { Button } from '../../../../presentation/workbench'
export function LocationField({ value, onBrowse, busy, label = 'Location' }: { value: string; onBrowse: () => void; busy: boolean; label?: string }) {
  return <div className="grid min-w-0 gap-2"><span className="text-whx-label font-medium">{label}</span><div className="flex h-10 min-w-0 items-center gap-3 rounded-lg border border-whx-border bg-whx-control p-1 pl-3"><Icon name="folder" size={16}/><span className="min-w-0 flex-1 truncate font-mono text-whx-caption text-whx-soft" title={value}>{value || 'Choose a folder on this computer'}</span><Button className="!h-7 !min-h-7 !px-2 !py-1" icon="folder" disabled={busy} onClick={onBrowse}>Browse</Button></div></div>
}
