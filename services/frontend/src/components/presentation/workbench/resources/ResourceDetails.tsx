import { useContext, useState, type ReactNode } from 'react'
import { SimplifiedResourceContext } from './resourceContext'
import { Icon } from '../../chrome/Icon'
export function ResourceDetails({ title, detail, initiallyOpen = false, children }: { title: string; detail?: string; initiallyOpen?: boolean; children: ReactNode }) {
  const simplified = useContext(SimplifiedResourceContext)
  const [open, setOpen] = useState(initiallyOpen)
  if (!simplified) return <>{children}</>
  return <details open={open} onToggle={event => setOpen(event.currentTarget.open)} className="group/resource min-w-0 overflow-hidden rounded-xl border border-whx-border-soft bg-whx-surface">
    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-whx-label font-medium text-whx-text [&::-webkit-details-marker]:hidden">
      <span className="shrink-0 transition-transform group-open/resource:rotate-90"><Icon name="chevron-right" size={14}/></span>
      <span className="min-w-0 flex-1">{title}</span>{detail && <small className="text-whx-caption font-normal text-whx-faint">{detail}</small>}
    </summary>
    <div className="min-w-0 border-t border-whx-border-soft p-2">{children}</div>
  </details>
}
