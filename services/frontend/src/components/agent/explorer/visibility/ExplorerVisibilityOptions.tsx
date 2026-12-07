import { translate as uiText } from '../../../../lib/workspace/localization'
import { useExplorerVisibility } from './preferences'

export function ExplorerVisibilityOptions({ project }: { project: string }) {
  const { enabled, toggle } = useExplorerVisibility(project)
  return <div className="border-y border-whx-border-soft py-2">
    <label className="!m-0 !flex !h-8 !min-h-0 cursor-pointer !items-center !gap-2 rounded !px-1 !py-0 !text-whx-label hover:bg-whx-control">
      <input type="checkbox" checked={enabled} onChange={toggle} className="!m-0 !size-3.5 !min-h-0 !shrink-0 !p-0 accent-[var(--theme-accent)]"/>
      <span>{uiText('Show hidden files')}</span>
    </label>
    <p className="!mb-0 !mt-1 !text-whx-caption !text-whx-faint">{uiText('Includes generated folders such as dist. Saved for this project.')}</p>
  </div>
}
