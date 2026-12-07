import { translate as uiText } from '../../../../lib/workspace/localization'
import { useState } from 'react'
import { EditorDialog } from '../../../editor/dialogs'
import { Button, Field, Input } from '../../../presentation/workbench'
import { absoluteWorkspacePath } from '../../../../lib/editor/files'
import { validateLeafName } from '../projectExplorerModel'
export type NameRequest = { title: string; parent: string; initial: string; confirm: string; deleting?: boolean; directory?: boolean; description?: string; submit?: (name: string) => Promise<void> }
export function NameDialog({ project, request, onFinish }: { project: string; request: NameRequest; onFinish: (value?: string) => void }) {
  const [name, setName] = useState(request.initial)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  async function submit() {
    if (saving || (!request.deleting && error)) return
    const value = request.deleting ? 'confirm' : name.trim()
    setSaving(true); setFailure('')
    try { await request.submit?.(value); onFinish(value) }
    catch (reason) { setFailure(reason instanceof Error ? reason.message : 'File operation failed') }
    finally { setSaving(false) }
  }
  const invalid = validateLeafName(name)
  const error = invalid ? !name.trim() ? 'Enter a name.' : 'Use a single name without slashes or parent directory segments.' : undefined
  const target = request.parent ? `${request.parent}/${name.trim()}` : name.trim()
  return <EditorDialog title={uiText(request.title)} path={absoluteWorkspacePath(project, request.deleting ? request.parent : target)} onClose={() => { if (!saving) onFinish() }}>
    <form onSubmit={event => { event.preventDefault(); void submit() }}>
      <div className="grid gap-4 p-5">{request.description && <p className="!m-0 text-whx-label text-whx-faint">{uiText(request.description)}</p>}{request.deleting ? <p className="!m-0 text-whx-label leading-relaxed text-whx-soft">{request.directory ? uiText('This folder and all its contents will be permanently deleted.') : uiText('This file will be permanently deleted.')} {uiText('Open tabs for this path will close.')}</p> : <><Field label={uiText("Name")}><Input data-editor-autofocus autoFocus aria-label={uiText("Name")} value={name} onChange={event => setName(event.target.value)} autoComplete="off" spellCheck={false}/></Field><span className="text-whx-caption text-whx-faint">{name && error ? error : uiText('Choose a name in this folder. Existing items will not be replaced.')}</span></>}</div>
      {failure && <p role="alert" className="m-0 px-5 pb-3 text-whx-label text-whx-danger">{failure}</p>}
      <footer className="flex justify-end gap-2 border-t border-whx-border-soft bg-whx-side px-4 py-3"><Button data-editor-autofocus={request.deleting ? true : undefined} autoFocus={request.deleting} disabled={saving} onClick={() => onFinish()}>{uiText("Cancel")}</Button><Button type="submit" tone={request.deleting ? 'danger' : 'primary'} disabled={saving || (!request.deleting && Boolean(error))}>{uiText(saving ? 'Saving…' : request.confirm)}</Button></footer>
    </form>
  </EditorDialog>
}
