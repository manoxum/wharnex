import type { CSSProperties } from 'react'
import { stableProjectHue } from '../../../../../../lib/project'
import { Icon } from '../../../../../presentation/chrome/Icon'
import { projectName, projectLocation } from './projectDisplay'
/** Open, chat working and terminal running: one coloured dot each, the live ones pulsing. */
export type ProjectRowActivity = { open?: boolean; working?: boolean; terminals?: number }
function ActivityDot({ tone, pulse, label }: { tone: string; pulse: boolean; label: string }) {
  return <span title={label} data-project-activity={label} className={`relative grid size-2 place-items-center rounded-full ${tone} ${pulse ? 'before:absolute before:inset-0 before:rounded-full before:bg-inherit motion-safe:before:animate-ping' : ''}`}><span className="sr-only">{label}</span></span>
}
export function ProjectRow({ path, current, pinned, external, disabled, manageDisabled, onChoose, onManage, activity = {} }: {path:string;current:boolean;pinned:boolean;external:boolean;disabled:boolean;manageDisabled:boolean;onChoose:()=>void;onManage:()=>void;activity?:ProjectRowActivity}){
  const terminals = activity.terminals || 0
  return <div style={{ '--project-hue': stableProjectHue(path) } as CSSProperties} className={`group/project flex min-w-0 items-center gap-1 rounded-lg border transition-colors ${current?'border-whx-primary/15 bg-whx-primary/5':'border-transparent hover:bg-whx-hover'}`}>
    <button type="button" data-project-select aria-label={`${projectName(path)}${external?' · Bring window to front':''} · ${path}`} aria-current={current?'page':undefined} disabled={disabled} onClick={onChoose} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border-0 bg-transparent px-2 py-1 text-left text-whx-text focus-visible:outline-whx-focus disabled:opacity-50">
      <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${current?'bg-whx-primary/10 text-whx-primary':'bg-[color-mix(in_srgb,hsl(var(--project-hue)_70%_50%)_10%,var(--theme-surface))] text-[color-mix(in_srgb,hsl(var(--project-hue)_65%_50%)_70%,var(--theme-text))]'}`}><Icon name={external?'external':'folder'} size={15}/></span>
      <span className="grid min-w-0 flex-1 gap-0.5"><strong className="truncate text-whx-label font-semibold">{projectName(path)}</strong><small className="truncate text-[11px] leading-3.5 text-whx-faint">{projectLocation(path)}</small></span>
      {(activity.open||activity.working||terminals>0)&&<span className="flex shrink-0 items-center gap-1.5" aria-label="Project activity">
        {activity.open&&<ActivityDot tone="bg-whx-success" pulse={false} label="Open"/>}
        {activity.working&&<ActivityDot tone="bg-whx-accent" pulse label="Chat working"/>}
        {terminals>0&&<ActivityDot tone="bg-whx-info" pulse label={`Terminal running (${terminals})`}/>}
      </span>}
      {current?<span className="shrink-0 text-[10px] font-medium text-whx-primary">Current</span>:pinned?<span className="shrink-0 text-whx-faint"><Icon name="pin" size={12}/></span>:null}
    </button>
    <button type="button" aria-label={`Project actions for ${projectName(path)}`} title="Project actions" disabled={manageDisabled} onClick={onManage} className="mr-1.5 grid size-7 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-surface hover:text-whx-text focus-visible:outline-whx-focus disabled:opacity-50"><Icon name="more-horizontal" size={16}/></button>
  </div>
}
