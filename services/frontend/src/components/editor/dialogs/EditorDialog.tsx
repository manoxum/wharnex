import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from '../../presentation/workbench'
export function EditorDialog({ title, path, children, onClose, wide = false, search = false, closeLabel = 'Close dialog', label }: { title: string; path?: string; children: ReactNode; onClose: () => void; wide?: boolean; search?: boolean | 'project'; closeLabel?: string; label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const projectSearch = search === 'project'
  const dialogSize = wide ? '!h-[min(780px,85vh)] !w-[min(1240px,calc(100vw-40px))]'
    : projectSearch ? '!fixed !inset-x-0 !top-[max(3.5rem,10vh)] !bottom-auto !mx-auto !my-0 !w-[min(560px,calc(100vw-24px))] backdrop:!bg-black/15'
    : search ? '!w-[min(720px,calc(100vw-32px))]' : '!w-[min(480px,calc(100vw-32px))]'
  useEffect(() => { const element = dialog.current; if (element?.showModal) element.showModal(); else element?.setAttribute('open',''); element?.querySelector<HTMLElement>('[data-editor-autofocus]')?.focus(); return () => element?.close?.() }, [])
  return createPortal(<dialog ref={dialog} aria-label={label} aria-labelledby={label ? undefined : id} onCancel={event => { event.preventDefault(); onClose() }} className={`!m-auto !max-w-none !overflow-hidden ${projectSearch ? '!rounded-lg' : '!rounded-xl'} !border !border-whx-border !bg-whx-surface !p-0 !text-whx-text !shadow-2xl backdrop:bg-black/35 ${dialogSize}`}>
    <div className={`flex min-h-0 flex-col ${wide ? 'h-full' : ''}`}>
      <header className={`flex min-w-0 shrink-0 items-center gap-3 border-b border-whx-border-soft bg-whx-side ${projectSearch ? 'px-3 py-0.5' : 'px-4 py-2'}`}><div className="grid min-w-0 flex-1 gap-1"><strong id={id} className="text-whx-label font-semibold">{title}</strong>{path && <span className="truncate font-mono text-whx-caption text-whx-faint" title={path}>{path}</span>}</div><IconButton label={closeLabel} icon="close" onClick={onClose}/></header>
      {children}
    </div>
  </dialog>, document.body)
}
