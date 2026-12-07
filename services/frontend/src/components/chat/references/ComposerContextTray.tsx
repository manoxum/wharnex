import { translate as uiText } from '../../../lib/workspace/localization'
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
  const [expandedOverride, setExpanded] = useState<boolean>()
  const expanded = expandedOverride ?? (attachments.length > 0)
  const panelID = useId()
  const count = directives.length + attachments.length
  if (!count) return null

  return <section className="mx-3 mb-2 shrink-0 rounded-lg border border-whx-border-soft bg-whx-side/40" aria-label={uiText("Message references")}>
    <button type="button" aria-label={uiText(expanded ? 'Hide reference previews' : 'Show reference previews')} aria-expanded={expanded} aria-controls={panelID} onClick={() => setExpanded(!expanded)} className="flex min-h-8 w-full min-w-0 items-center gap-2 rounded-lg !border-0 !bg-transparent !shadow-none px-3 py-1.5 text-left text-whx-soft hover:!bg-whx-hover focus-visible:outline-whx-focus">
      <span className="text-whx-primary"><Icon name="link" size={14}/></span>
      <span className="text-whx-caption font-medium">{uiText("References")}</span>
      <span className="rounded bg-whx-surface px-1.5 font-mono text-[10px] text-whx-faint">{count}</span>
      <span className={`ml-auto shrink-0 text-whx-faint motion-safe:transition-transform ${expanded ? 'rotate-90' : ''}`}><Icon name="chevron-right" size={13}/></span>
    </button>
    <div id={panelID} hidden={!expanded} className="border-t border-whx-border-soft" aria-label={uiText("Reference previews")}>
      <div className="flex flex-wrap gap-1.5 p-2">
        {directives.map(directive => <ComposerReferenceThumbnail key={`${directive.kind}-${directive.start}-${directive.end}-${directive.value}`} session={session} directive={directive} attachments={attachments} chatFiles={chatFiles} libraryArtifacts={libraryArtifacts} projectTodos={projectTodos} onRemove={() => onRemoveDirective(directive)}/>)}
        {attachments.map(file => <ComposerAttachmentChip key={`${file.name}-${file.size}-${file.lastModified}`} file={file} onRemove={() => onRemoveFile(file)}/>)}
      </div>
    </div>
  </section>
}
