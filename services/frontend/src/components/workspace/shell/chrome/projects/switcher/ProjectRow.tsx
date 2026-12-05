import type { CSSProperties } from 'react'
import { stableProjectHue } from '../../../../../../lib/project'
import { Icon } from '../../../../../presentation/chrome/Icon'
import { projectName, projectLocation } from './projectDisplay'
export function ProjectRow({ path, current, pinned, external, disabled, manageDisabled, onChoose, onManage }: {path:string;current:boolean;pinned:boolean;external:boolean;disabled:boolean;manageDisabled:boolean;onChoose:()=>void;onManage:()=>void}){
  return <div style={{ '--project-hue': stableProjectHue(path) } as CSSProperties} className={`group/project flex min-w-0 items-center gap-1 rounded-lg border transition-colors ${current?'border-whx-primary/15 bg-whx-primary/5':'border-transparent hover:bg-whx-hover'}`}>
    <button type="button" data-project-select aria-label={`${projectName(path)}${external?' · Bring window to front':''} · ${path}`} aria-current={current?'page':undefined} disabled={disabled} onClick={onChoose} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left text-whx-text focus-visible:outline-whx-focus disabled:opacity-50">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${current?'bg-whx-primary/10 text-whx-primary':'bg-[color-mix(in_srgb,hsl(var(--project-hue)_70%_50%)_10%,var(--theme-surface))] text-[color-mix(in_srgb,hsl(var(--project-hue)_65%_50%)_70%,var(--theme-text))]'}`}><Icon name={external?'external':'folder'} size={17}/></span>
      <span className="grid min-w-0 flex-1 gap-1"><strong className="truncate text-whx-label font-semibold">{projectName(path)}</strong><small className="truncate text-[11px] leading-3.5 text-whx-faint">{projectLocation(path)}</small></span>
      {current?<span className="shrink-0 text-[10px] font-medium text-whx-primary">Current</span>:pinned?<span className="shrink-0 text-whx-faint"><Icon name="pin" size={12}/></span>:null}
    </button>
    <button type="button" aria-label={`Project actions for ${projectName(path)}`} title="Project actions" disabled={manageDisabled} onClick={onManage} className="mr-1.5 grid size-7 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-surface hover:text-whx-text focus-visible:outline-whx-focus disabled:opacity-50"><Icon name="more-horizontal" size={16}/></button>
  </div>
}
