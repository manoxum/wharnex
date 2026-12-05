import { ReferenceCard } from '../references'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AttachmentInspection, ChatFileRecord, ManagedArtifact, ProjectTodo, Session } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { canonicalDirective, directiveChipLabel, directiveKindLabel, type ComposerDirective } from '../../../lib/chat/composer/composerDirectives'
import { formatBytes } from '../../../lib/desktop/bridge/desktop'
import { ArtifactPreview } from '../../artifacts/explorer/ArtifactPreview'
import { ArtifactViewerModal, type ArtifactViewerItem } from '../../artifacts/explorer/ArtifactViewerModal'
import { ChatAttachmentViewer } from './ChatAttachmentViewer'
import { Icon } from '../../presentation/chrome/Icon'
import { ReferenceDialog } from '../references/dialogs/ReferenceDialog'

type Props = {
  session: Session
  directive: ComposerDirective
  attachments: File[]
  chatFiles: ChatFileRecord[]
  libraryArtifacts: ManagedArtifact[]
  projectTodos: ProjectTodo[]
  onRemove: () => void
}

type ArtifactTarget = {
  sessionId: string
  artifactId?: string
  bundleId?: string
  item: ArtifactViewerItem
}

export function ComposerReferenceThumbnail({ session, directive, attachments, chatFiles, libraryArtifacts, projectTodos, onRemove }: Props) {
  const [viewerOpen, setViewerOpen] = useState(false)
  return <Fragment>
    <ReferenceCard directive={directive} onOpen={() => setViewerOpen(true)} onRemove={onRemove}/>
    {viewerOpen && <ComposerReferenceViewer session={session} directive={directive} attachments={attachments} chatFiles={chatFiles} libraryArtifacts={libraryArtifacts} projectTodos={projectTodos} onClose={() => setViewerOpen(false)}/>}
  </Fragment>
}

function ComposerReferenceViewer({ session, directive, attachments, chatFiles, libraryArtifacts, projectTodos, onClose }: Omit<Props, 'onRemove'> & { onClose: () => void }) {
  const artifactTarget = useMemo(() => resolveArtifactTarget(session, directive, chatFiles, libraryArtifacts), [chatFiles, directive, libraryArtifacts, session])
  const uploadedFile = useMemo(() => directive.kind === 'see' && directive.project === 'upload' ? attachments.find((file) => file.name === directive.path) : undefined, [attachments, directive])

  if (artifactTarget) {
    return <ArtifactViewerModal sessionId={artifactTarget.sessionId} artifactId={artifactTarget.artifactId} bundleId={artifactTarget.bundleId} items={[artifactTarget.item]} initialIndex={0} onClose={onClose}/>
  }
  if (uploadedFile) return <ChatAttachmentViewer source={{ file: uploadedFile }} onClose={onClose}/>

  return <ReferenceDetailModal session={session} directive={directive} todo={directive.kind === 'todo' ? projectTodos.find((item) => item.id === directive.value) : undefined} onClose={onClose}/>
}

function ReferenceDetailModal({ session, directive, todo, onClose }: { session: Session; directive: ComposerDirective; todo?: ProjectTodo; onClose: () => void }) {
  const [inspection, setInspection] = useState<AttachmentInspection>()
  const [inspectionError, setInspectionError] = useState('')
  const [loading, setLoading] = useState(false)
  const inspectionRequest = useMemo(() => inspectionForDirective(directive), [directive])
  const projectPath = projectPreviewPath(directive)
  const projectFile = projectPath ? session.context.manifest.files.find((file) => file.path === projectPath) : undefined
  const projectDirectoryEntries = projectPath && !projectFile
    ? session.context.manifest.files.filter((file) => file.path.startsWith(`${projectPath.replace(/\/$/, '')}/`)).slice(0, 120)
    : []

  useEffect(() => {
    let alive = true
    if (!inspectionRequest) { setInspection(undefined); setInspectionError(''); setLoading(false); return () => { alive = false } }
    setLoading(true); setInspection(undefined); setInspectionError('')
    const request = inspectionRequest.kind === 'ref'
      ? api.referenceInspection(session.id, inspectionRequest.marker)
      : api.attachmentInspection(session.id, inspectionRequest.marker)
    void request.then((result) => { if (alive) setInspection(result) }).catch((cause) => {
      if (alive) setInspectionError(cause instanceof Error ? cause.message : 'Não foi possível carregar a referência.')
    }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [inspectionRequest, session.id])

  const title = directiveChipLabel(directive)
  const body = <ReferenceDialog closeLabel="Fechar visualização da referência" title={title} label={`Visualizar referência @${directive.kind} ${title}`} subtitle={`@${directive.kind} · ${directiveKindLabel(directive.kind)}`} icon={directiveIcon(directive.kind)} onClose={onClose} notice={<code className="composer-reference-marker break-all">{canonicalDirective(directive)}</code>}>
      <div className="composer-reference-stage min-h-0 text-whx-text [&_pre]:!bg-whx-surface [&_pre]:!text-whx-text">
        {directive.kind === 'todo' ? <TodoReference todo={todo} id={directive.value}/> : null}
        {projectFile && projectPath ? <ArtifactPreview sessionId={session.id} path={projectPath} url={api.filePreviewURL(session.id, projectPath)} size={projectFile.size}/> : null}
        {!projectFile && projectDirectoryEntries.length > 0 ? <ReferenceEntryList title={`${projectDirectoryEntries.length} ficheiro(s) no diretório`} entries={projectDirectoryEntries.map((file) => ({ path: file.path, size: file.size, status: 'included' }))}/> : null}
        {loading ? <div className="artifact-preview-empty"><span className="spinner"/>A resolver a referência…</div> : null}
        {inspectionError ? <div className="artifact-preview-empty composer-error"><Icon name="alert" size={22}/><strong>Referência indisponível</strong><span>{inspectionError}</span></div> : null}
        {inspection ? <InspectionReference inspection={inspection}/> : null}
        {!todo && directive.kind === 'todo' ? <ReferenceUnavailable text={`O TODO ${directive.value} já não está disponível no snapshot do projeto.`}/> : null}
        {!loading && !inspection && !inspectionError && !projectFile && !projectDirectoryEntries.length && directive.kind !== 'todo' ? <ReferenceUnavailable text={referenceFallback(directive)}/> : null}
      </div>
  </ReferenceDialog>
  return createPortal(body, document.body)
}

function TodoReference({ todo, id }: { todo?: ProjectTodo; id: string }) {
  if (!todo) return null
  return <div className="composer-reference-detail todo-detail">
    <div className="composer-reference-facts"><span><b>Estado</b>{todo.status === 'done' ? 'Concluído' : 'Aberto'}</span>{todo.kind && <span><b>Tipo</b>{todo.kind}</span>}{todo.urgency && <span><b>Urgência</b>{todo.urgency}</span>}<span><b>ID</b>{id}</span></div>
    <h3>{todo.body}</h3>
    {todo.description && <p>{todo.description}</p>}
    {todo.pre_plan?.length ? <><h4>Pré-plano</h4><ul>{todo.pre_plan.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></> : null}
    {todo.project_files?.length ? <><h4>Ficheiros do projeto</h4><ul>{todo.project_files.map((path) => <li key={path}><code>{path}</code></li>)}</ul></> : null}
    {todo.attachments?.length ? <><h4>Anexos</h4><ul>{todo.attachments.map((attachment) => <li key={attachment.storage_ref}>{attachment.name} · {formatBytes(attachment.size)}</li>)}</ul></> : null}
  </div>
}


function InspectionReference({ inspection }: { inspection: AttachmentInspection }) {
  const entries = inspection.entries.slice(0, 160)
  return <div className="composer-reference-detail inspection-detail">
    <div className="composer-reference-facts"><span><b>Raiz</b>{inspection.root}</span><span><b>Tipo</b>{inspection.kind}</span><span><b>Incluídos</b>{inspection.included_files} ficheiro(s)</span><span><b>Tamanho</b>{formatBytes(inspection.included_bytes)}</span>{inspection.excluded_items > 0 && <span><b>Excluídos</b>{inspection.excluded_items}</span>}</div>
    {inspection.truncated && <div className="artifact-preview-warning">A inventariação foi truncada pelos limites de contexto.</div>}
    {entries.length ? <ReferenceEntryList title={`${entries.length}${inspection.entries.length > entries.length ? '+' : ''} entrada(s) visíveis`} entries={entries}/> : <ReferenceUnavailable text="A referência não contém ficheiros visíveis no contexto atual."/>}
  </div>
}

function ReferenceEntryList({ title, entries }: { title: string; entries: Array<{ path: string; size?: number; status?: string }> }) {
  return <div className="composer-reference-entry-list grid gap-2 [&_h4]:!m-0 [&_h4]:!text-whx-caption [&_h4]:!font-medium [&_ul]:!m-0 [&_ul]:!list-none [&_ul]:!p-0 [&_li]:flex [&_li]:items-center [&_li]:justify-between [&_li]:gap-3 [&_li]:border-b [&_li]:border-whx-border-soft [&_li]:py-2 [&_li_span]:flex [&_li_span]:min-w-0 [&_li_span]:items-center [&_li_span]:gap-2 [&_code]:break-all [&_code]:text-whx-soft [&_small]:shrink-0 [&_small]:text-whx-faint"><h4>{title}</h4><ul>{entries.map((entry) => <li key={entry.path}><span><Icon name={entry.path.endsWith('/') ? 'folder' : 'file'} size={12}/><code>{entry.path}</code></span><small>{entry.size !== undefined ? formatBytes(entry.size) : ''}{entry.status && entry.status !== 'included' ? ` · ${entry.status}` : ''}</small></li>)}</ul></div>
}

function ReferenceUnavailable({ text }: { text: string }) {
  return <div className="artifact-preview-empty"><Icon name="info" size={24}/><strong>Detalhes da referência</strong><span>{text}</span></div>
}

function resolveArtifactTarget(session: Session, directive: ComposerDirective, chatFiles: ChatFileRecord[], libraryArtifacts: ManagedArtifact[]): ArtifactTarget | undefined {
  if (directive.kind === 'chat') {
    if (directive.value.startsWith('entry|')) {
      const [, bundleId, path] = directive.value.split('|', 3)
      if (!bundleId || !path) return undefined
      const record = chatFiles.find((item) => item.artifact_id === bundleId && item.path === path)
      return { sessionId: session.id, bundleId, item: { path, size: record?.size || 0, label: record?.name || path, content_type: record?.content_type } }
    }
    const artifactId = directive.value.startsWith('artifact|') ? directive.value.slice('artifact|'.length) : ''
    const artifact = artifactId
      ? (session.artifacts || []).find((item) => item.id === artifactId)
      : [...(session.artifacts || [])].reverse().find((item) => item.name === directive.value)
    if (!artifact) return undefined
    return { sessionId: session.id, artifactId: artifact.id, item: { path: artifact.name, size: artifact.size, label: artifact.name, content_type: artifact.content_type } }
  }
  if (directive.kind === 'lib') {
    const [prefix, sourceSession, artifactId] = directive.value.split('|')
    if (prefix !== 'session' || !sourceSession || !artifactId) return undefined
    const item = libraryArtifacts.find((candidate) => candidate.session_id === sourceSession && candidate.artifact.id === artifactId)
    if (!item) return undefined
    return { sessionId: sourceSession, artifactId, item: { path: item.artifact.name, size: item.artifact.size, label: item.artifact.name, content_type: item.artifact.content_type } }
  }
  return undefined
}

function inspectionForDirective(directive: ComposerDirective): { kind: 'ref' | 'attach'; marker: string } | undefined {
  if (directive.kind === 'ref' || directive.kind === 'attach') return { kind: directive.kind, marker: canonicalDirective(directive) }
  if (directive.kind !== 'see') return undefined
  if (directive.value.startsWith('ref|')) {
    return { kind: 'ref', marker: canonicalDirective({ kind: 'ref', value: `${directive.project}/${directive.path}` }) }
  }
  if (directive.value.startsWith('attach|')) {
    const root = directive.project.replace(/\/$/, '')
    return { kind: 'attach', marker: canonicalDirective({ kind: 'attach', value: `${root}/${directive.path}` }) }
  }
  return undefined
}

function projectPreviewPath(directive: ComposerDirective) {
  if (directive.kind === 'file') return directive.path
  if (directive.kind === 'see' && directive.project === 'project') return directive.path
  return ''
}

function referenceFallback(directive: ComposerDirective) {
  if (directive.kind === 'chat') return 'O artefacto referido já não está indexado neste chat.'
  if (directive.kind === 'lib') return 'O artefacto referido já não está disponível na biblioteca carregada.'
  if (directive.kind === 'see' && directive.project === 'upload') return 'O upload referido já não está presente no composer.'
  if (directive.kind === 'see') return `Fonte ${directive.project || 'desconhecida'} · ${directive.path}`
  if (directive.kind === 'file') return `O caminho ${directive.path} não está presente no manifesto atual.`
  return canonicalDirective(directive)
}

function directiveIcon(kind: ComposerDirective['kind']): Parameters<typeof Icon>[0]['name'] {
  if (kind === 'attach') return 'folder'
  if (kind === 'todo') return 'check'
  if (kind === 'file') return 'file'
  if (kind === 'see') return 'link'
  if (kind === 'chat') return 'history'
  if (kind === 'lib') return 'archive'
  return 'workspace'
}
