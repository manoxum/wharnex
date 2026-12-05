import { translate as uiText, formatMessage } from '../../../../../../lib/workspace/localization'
import { Icon } from '../../../../../presentation/chrome/Icon'
import { projectName, projectLocation } from './projectDisplay'
export function ProjectActions({ path, pinned, busy, bound, canForget, onPin, onCopy, onUnbind, onForget, onBack, onLink }: {onLink?:()=>void;path:string;pinned:boolean;busy:boolean;bound:boolean;canForget:boolean;onPin:()=>void;onCopy:()=>void;onUnbind:()=>void;onForget:()=>void;onBack:()=>void}){
  const name=projectName(path)
  const action='flex min-h-11 w-full items-center gap-3 rounded-lg border-0 bg-transparent px-3 py-2 text-left text-whx-label text-whx-soft hover:bg-whx-hover focus-visible:outline-whx-focus disabled:opacity-45'
  return <div className="grid gap-3 p-3">
    <button type="button" data-project-back onClick={onBack} className="flex w-fit items-center gap-2 border-0 bg-transparent px-1 py-1 text-whx-caption text-whx-faint hover:text-whx-text"><Icon name="arrow-left" size={13}/>Back to projects</button>
    <div className="flex min-w-0 items-center gap-3 px-1"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-whx-primary/10 text-whx-primary"><Icon name="folder" size={20}/></span><span className="grid min-w-0 gap-1"><strong className="truncate text-whx-label font-semibold">{name}</strong><small className="text-whx-caption text-whx-faint">{projectLocation(path)}</small></span></div>
    <div className="flex min-w-0 items-start gap-2 rounded-lg border border-whx-border-soft bg-whx-side p-2.5"><code className="min-w-0 flex-1 break-all font-mono text-[11px] leading-5 text-whx-soft">{path}</code><button type="button" onClick={onCopy} aria-label={`Copy path for ${name}`} title="Copy full path" className="grid size-6 shrink-0 place-items-center rounded border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-hover"><Icon name="copy" size={13}/></button></div>
    <div className="grid gap-0.5 border-t border-whx-border-soft pt-2">
      <button type="button" aria-label={formatMessage(pinned?'Desafixar projeto {name}':'Fixar projeto {name}',{name})} aria-pressed={pinned} onClick={onPin} className={action}><Icon name="pin" size={16}/><span>{pinned?'Unpin project':'Pin to favorites'}</span></button>
      {bound&&<button type="button" aria-label={formatMessage('Desvincular {name} pelo menu de projetos',{name})} disabled={busy} onClick={onUnbind} className={action}><Icon name="close" size={16}/><span>Close project</span></button>}
      {!bound&&onLink&&<button type="button" disabled={busy} aria-label={formatMessage('Vincular {name}',{name})} onClick={onLink} className={action}><Icon name="link" size={16}/><span>Link to this window</span></button>}
      {!bound&&canForget&&<button type="button" aria-label={formatMessage('Remover {name} dos recentes',{name})} title={uiText('Remover dos recentes; mantém os ficheiros no disco')} disabled={busy} onClick={onForget} className={action}><Icon name="history" size={16}/><span>Remove from recent projects</span></button>}
    </div>
  </div>
}
