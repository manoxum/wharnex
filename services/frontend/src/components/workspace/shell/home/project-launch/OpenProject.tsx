import { Button } from '../../../../presentation/workbench'
export function OpenProject({ busy, onBrowse }: { busy: boolean; onBrowse: () => void }) {
  return <div className="flex items-center justify-between gap-3 border-t border-whx-border-soft px-3 py-2">
    <span className="text-whx-caption text-whx-faint">Continue with a recent project below.</span>
    <Button icon="folder" disabled={busy} onClick={onBrowse}>Choose project folder</Button>
  </div>
}
