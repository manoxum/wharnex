import { useId, useState } from 'react'
import type { ChatFileRecord, ManagedArtifact, ProjectTodo, Session } from '../../../types'
import type { ComposerDirective } from '../../../lib/chat/composer/composerDirectives'
import { Icon } from '../../presentation/chrome/Icon'
import { ComposerAttachmentChip } from '../attachments/ChatAttachmentCard'
import { ComposerReferenceThumbnail } from '../attachments/ComposerReferenceThumbnail'

export function ComposerContextTray({ session, directives, attachments, chatFiles, libraryArtifacts, projectTodos, onRemoveFile, onRemoveDirective }: {
  session: Session; directives: ComposerDirective[]; attachments: File[]; chatFiles: ChatFileRecord[]; libraryArtifacts: ManagedArtifact[]; projectTodos: ProjectTodo[]
  onRemoveFile: (file: File) => void; onRemoveDirective: (directive: ComposerDirective) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const panelID = useId()
  return <>
    {attachments.length > 0 && <div className="composer-attachments" aria-label="Attached files">{attachments.map(file=><ComposerAttachmentChip key={`${file.name}-${file.size}-${file.lastModified}`} file={file} onRemove={()=>onRemoveFile(file)}/>)}</div>}
    {directives.length > 0 && <section className="@container mx-3 mb-2 shrink-0 overflow-hidden rounded-lg border border-whx-border-soft bg-whx-side/40" aria-label="Message references">
      <button type="button" aria-label={expanded?'Hide reference previews':'Show reference previews'} aria-expanded={expanded} aria-controls={panelID} onClick={()=>setExpanded(value=>!value)} className="flex min-h-9 w-full min-w-0 items-center gap-2.5 !border-0 !bg-transparent !shadow-none px-3 py-1.5 text-left text-whx-soft hover:bg-whx-hover focus-visible:outline-whx-focus">
        <span className="text-base font-medium text-whx-primary" aria-hidden="true">@</span><span className="text-whx-caption font-medium">References</span><span className="rounded bg-whx-surface px-1.5 font-mono text-[10px] text-whx-faint">{directives.length}</span><span className="ml-auto hidden truncate @min-[360px]:block text-[10px] text-whx-faint">{expanded?'Preview & manage':'Included in this message'}</span><span className={`shrink-0 text-whx-faint transition-transform ${expanded?'rotate-90':''}`}><Icon name="chevron-right" size={13}/></span>
      </button>
      <div id={panelID} hidden={!expanded} className="border-t border-whx-border-soft" aria-label="Reference previews">
        <div className="flex flex-wrap gap-2 p-2.5">{directives.map(directive=><ComposerReferenceThumbnail key={`${directive.kind}-${directive.start}-${directive.end}-${directive.value}`} session={session} directive={directive} attachments={attachments} chatFiles={chatFiles} libraryArtifacts={libraryArtifacts} projectTodos={projectTodos} onRemove={()=>onRemoveDirective(directive)}/>)}</div>
      </div>
    </section>}
  </>
}
