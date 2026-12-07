import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ChatAttachmentInfo } from '../../../types'
import { artifactPreviewDefinition, type ArtifactPreviewKind } from '../../../lib/artifacts/bundles/artifactPreviewRegistry'
import { desktopBridge, formatBytes } from '../../../lib/desktop/bridge/desktop'
import { canCopyAttachmentFile, canCopyAttachmentImage, copyAttachmentFile, copyAttachmentImage } from '../../../lib/desktop/bridge/attachmentClipboard'
import { storedAttachmentFile } from '../../../lib/project/context/projectTodoForwarding'
import { ArtifactPreview } from '../../artifacts/explorer/ArtifactPreview'
import { Icon } from '../../presentation/chrome/Icon'
import { ContentWindow } from '../../presentation/dialogs/ContentWindow'
import { mediaWindowBody } from '../../artifacts/explorer/viewer/windowAppearance'

type AttachmentViewerSource =
  | { file: File; attachment?: never }
  | { file?: never; attachment: ChatAttachmentInfo }

const headerAction = 'inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-lg border border-whx-border px-2 text-whx-caption text-whx-soft hover:bg-whx-hover'

export function ChatAttachmentViewer({ source, onClose }: { source: AttachmentViewerSource; onClose: () => void }) {
  const initialFile = 'file' in source ? source.file : undefined
  const attachment = 'attachment' in source ? source.attachment : undefined
  const [file, setFile] = useState<File | undefined>(initialFile)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'preview' | 'raw'>('preview')
  const [wrap, setWrap] = useState(false)
  const [copyError, setCopyError] = useState('')
  const [copied, setCopied] = useState<'image' | 'file' | 'error' | ''>('')
  const name = file?.name || attachment?.name || 'anexo'
  const size = file?.size ?? attachment?.size ?? 0
  const mime = file?.type || attachment?.mime || 'application/octet-stream'
  const kind = useMemo(() => localPreviewKind(name, mime), [mime, name])
  const definition = useMemo(() => artifactPreviewDefinition(name, kind), [kind, name])
  const [url, setURL] = useState('')

  useEffect(() => {
    if (initialFile) { setFile(initialFile); setError(''); return }
    const storageRef = attachment?.storageRef
    if (!storageRef) { setError('Este anexo histórico não tem uma cópia persistida para abrir.'); return }
    const bridge = desktopBridge()
    if (!bridge) { setError('Abrir anexos persistidos requer o Wharnex Desktop.'); return }
    let alive = true
    setFile(undefined); setError('')
    void bridge.attachments.read({ storageRef }).then((stored) => {
      if (alive) setFile(storedAttachmentFile(stored, attachment?.mime || 'application/octet-stream'))
    }).catch((cause) => {
      if (alive) setError(cause instanceof Error ? cause.message : 'Não foi possível abrir o anexo.')
    })
    return () => { alive = false }
  }, [attachment?.mime, attachment?.storageRef, initialFile])

  useEffect(() => {
    if (!file || typeof URL.createObjectURL !== 'function') { setURL(''); return }
    const next = URL.createObjectURL(file)
    setURL(next)
    return () => { if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(next) }
  }, [file])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(''), 2500)
    return () => window.clearTimeout(timer)
  }, [copied])
  const copy = (what: 'image' | 'file') => {
    if (!file) return
    setError('')
    void (what === 'image' ? copyAttachmentImage(file) : copyAttachmentFile(file)).then(
      () => setCopied(what),
      (cause) => { setCopied('error'); setCopyError(cause instanceof Error ? cause.message : 'Não foi possível copiar.') })
  }

  const canRaw = definition.capabilities.includes('raw')
  const canWrap = definition.capabilities.includes('wrap')
  const body = <ContentWindow title={name} label={`Abrir ${name}`} subtitle={`${formatBytes(size)} · ${mime} · Visualização local`} onClose={onClose} closeLabel="Fechar anexo" bodyClassName={mediaWindowBody}
    headerActions={url && <>
      {kind === 'image' && canCopyAttachmentImage() && <button type="button" className={headerAction} onClick={() => copy('image')} title="Copiar a imagem para a área de transferência"><Icon name="copy" size={13}/>{copied === 'image' ? 'Imagem copiada' : 'Copiar imagem'}</button>}
      {canCopyAttachmentFile() && <button type="button" className={headerAction} onClick={() => copy('file')} title={`Copiar ${name} como ficheiro para a área de transferência`}><Icon name="copy" size={13}/>{copied === 'file' ? 'Ficheiro copiado' : 'Copiar ficheiro'}</button>}
      <a className={headerAction} href={url} download={name} title={`Descarregar ${name}`}><Icon name="download" size={13}/>Descarregar</a></>}>
      <div className="artifact-viewer-toolbar">
        {canRaw && <div className="artifact-viewer-tool-group"><button type="button" aria-pressed={mode === 'raw'} onClick={() => setMode((value) => value === 'preview' ? 'raw' : 'preview')}>{mode === 'preview' ? 'Ver source' : 'Ver preview'}</button></div>}
        {canWrap && <div className="artifact-viewer-tool-group"><button type="button" aria-pressed={wrap} onClick={() => setWrap((value) => !value)}>Quebrar linhas</button></div>}
      </div>
      <div className="artifact-viewer-notices" role="status">{copied === 'error' && copyError}</div>
      <div className={`artifact-viewer-stage is-${definition.kind}`}>
        {error
          ? <div className="artifact-preview-empty"><Icon name="alert" size={26}/><strong>Não foi possível abrir o anexo</strong><span>{error}</span></div>
          : !file || !url
            ? <div className="artifact-preview-empty"><span className="spinner"/>A abrir o anexo…</div>
            : <ArtifactPreview path={name} url={url} size={file.size} kind={kind} mode={mode} wrap={wrap}/>}
      </div>
  </ContentWindow>

  return createPortal(body, document.body)
}

function localPreviewKind(name: string, mime: string): ArtifactPreviewKind {
  const inferred = artifactPreviewDefinition(name).kind
  // Browser/Electron can render the media/document formats below from a blob
  // URL. Office packages need the backend's bounded extractor and local HTML
  // would lack the artifact endpoint's restrictive response headers, so those
  // formats stay in safe binary/raw views instead of gaining active content or
  // being handed to an external application.
  if (inferred === 'office') return 'binary'
  if (inferred === 'html') return 'text'
  if (inferred !== 'binary') return inferred
  const normalized = mime.toLowerCase().split(';', 1)[0].trim()
  if (normalized.startsWith('image/')) return 'image'
  if (normalized.startsWith('audio/')) return 'audio'
  if (normalized.startsWith('video/')) return 'video'
  if (normalized === 'application/pdf') return 'pdf'
  if (normalized === 'text/html') return 'text'
  if (normalized === 'text/markdown') return 'markdown'
  if (normalized.startsWith('text/') || ['application/json', 'application/xml', 'application/javascript'].includes(normalized)) return 'text'
  return 'binary'
}
