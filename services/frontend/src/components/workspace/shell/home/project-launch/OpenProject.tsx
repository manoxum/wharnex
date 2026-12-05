import { Icon } from '../../../../presentation/chrome/Icon'
import { Button } from '../../../../presentation/workbench'
export function OpenProject({ busy, onBrowse }: { busy: boolean; onBrowse: () => void }) {
  return <div className="flex flex-wrap items-center gap-3 p-4 sm:gap-4">
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-whx-primary-soft text-whx-primary"><Icon name="folder" size={21}/></span>
    <div className="grid min-w-0 flex-1 basis-48 gap-1"><strong className="text-whx-label font-semibold">Open an existing project</strong><p className="!m-0 text-whx-caption leading-relaxed text-whx-faint">Choose a folder, or continue with a recent project below.</p></div>
    <Button tone="primary" icon="folder" disabled={busy} onClick={onBrowse}>Choose project folder</Button>
  </div>
}
