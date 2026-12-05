import type { ChatChangeFile } from '../../../types'
import { ChangeDiffEditor } from '../canvas/ChangeDiffEditor'
import { EditorDialog } from './EditorDialog'
export function EditorDiffDialog({ sessionID, path, file, description, fragmentOnly, onClose }: { sessionID: string; path: string; file?: ChatChangeFile; description?: string; fragmentOnly?: boolean; onClose: () => void }) {
  return <EditorDialog wide title="Review changes" path={path} label={`Diff de ${path}`} closeLabel="Fechar diff" onClose={onClose}>
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{file ? <ChangeDiffEditor afterLabel="Saved file" sessionId={sessionID} file={file} fragmentOnly={fragmentOnly}/> : <div className="grid flex-1 place-content-center gap-2 text-center text-whx-label text-whx-faint"><strong>No saved changes</strong><span>The saved file matches Git HEAD.</span></div>}</div>
    {description && <footer className="shrink-0 border-t border-whx-border-soft px-4 py-2 text-whx-caption text-whx-faint">{description}</footer>}
  </EditorDialog>
}
