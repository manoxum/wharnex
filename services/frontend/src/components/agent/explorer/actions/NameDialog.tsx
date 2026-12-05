import { useState } from 'react'
import { EditorDialog } from '../../../editor/dialogs'
import { Button, Field, Input } from '../../../presentation/workbench'
import { absoluteWorkspacePath } from '../../../../lib/editor/files'
import { validateLeafName } from '../projectExplorerModel'
export type NameRequest = { title: string; parent: string; initial: string; confirm: string; deleting?: boolean; directory?: boolean; description?: string }
export function NameDialog({ project, request, onFinish }: { project: string; request: NameRequest; onFinish: (value?: string) => void }) {
  const [name, setName] = useState(request.initial)
  const invalid = validateLeafName(name)
  const error = invalid ? !name.trim() ? 'Enter a name.' : 'Use a single name without slashes or parent directory segments.' : undefined
  const target = request.parent ? `${request.parent}/${name.trim()}` : name.trim()
  return <EditorDialog title={request.title} path={absoluteWorkspacePath(project, request.deleting ? request.parent : target)} onClose={() => onFinish()}>
    <form onSubmit={event => { event.preventDefault(); if (request.deleting || !error) onFinish(request.deleting ? 'confirm' : name.trim()) }}>
      <div className="grid gap-4 p-5">{request.description && <p className="!m-0 text-whx-label text-whx-faint">{request.description}</p>}{request.deleting ? <p className="!m-0 text-whx-label leading-relaxed text-whx-soft">{request.directory ? 'This folder and all its contents will be permanently deleted.' : 'This file will be permanently deleted.'} Open tabs for this path will close.</p> : <><Field label="Name"><Input data-editor-autofocus autoFocus aria-label="Name" value={name} onChange={event => setName(event.target.value)} autoComplete="off" spellCheck={false}/></Field><span className="text-whx-caption text-whx-faint">{name && error ? error : 'Choose a name in this folder. Existing items will not be replaced.'}</span></>}</div>
      <footer className="flex justify-end gap-2 border-t border-whx-border-soft bg-whx-side px-4 py-3"><Button data-editor-autofocus={request.deleting ? true : undefined} autoFocus={request.deleting} onClick={() => onFinish()}>Cancel</Button><Button type="submit" tone={request.deleting ? 'danger' : 'primary'} disabled={!request.deleting && Boolean(error)}>{request.confirm}</Button></footer>
    </form>
  </EditorDialog>
}
