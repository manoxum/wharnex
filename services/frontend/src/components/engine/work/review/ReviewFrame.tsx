import { translate as uiText } from '../../../../lib/workspace/localization'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'
import { IconButton } from '../../../presentation/workbench'
import { createPortal } from 'react-dom'

export function ReviewFrame({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const root = useRef<HTMLDialogElement>(null), title = useId()
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = root.current
    if (dialog?.showModal) dialog.showModal(); else dialog?.setAttribute('open','')
    return () => { dialog?.close?.(); if (previous?.isConnected) previous.focus() }
  }, [])
  return createPortal(<dialog ref={root} aria-labelledby={title} onCancel={event => { event.preventDefault(); onClose() }}
    className="!m-auto !h-[min(600px,calc(100dvh-32px))] !w-[min(920px,calc(100vw-32px))] !max-h-none !max-w-none !overflow-hidden !rounded-xl !border !border-whx-border !bg-whx-bg !p-0 !text-whx-text !shadow-2xl backdrop:bg-black/40">
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b border-whx-border-soft bg-whx-surface px-4 py-2"><span className="text-whx-accent"><Icon name="git" size={16}/></span><strong id={title} className="min-w-0 flex-1 text-whx-label font-semibold">{uiText('CLI review')}</strong><IconButton label={uiText('Close review')} icon="close" onClick={onClose}/></header>
      {children}
    </div>
  </dialog>, document.body)
}
