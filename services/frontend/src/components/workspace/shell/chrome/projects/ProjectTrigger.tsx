import { stableProjectHue } from '../../../../../lib/project'
import { projectTypingChrome } from '../../../projects/projectTabChrome'
import type { CSSProperties, Ref } from 'react'
import { Icon } from '../../../../presentation/chrome/Icon'

export function ProjectTrigger({ path, open, busy, typing, triggerRef, onClick }: { path: string; open: boolean; busy: boolean; typing?: boolean; triggerRef?: Ref<HTMLButtonElement>; onClick: () => void }) {
  const name = path.split(/[\\/]/).filter(Boolean).at(-1) || 'Projects'
  return <button ref={triggerRef} type="button" aria-label={`Switch project: ${name}`} aria-expanded={open} aria-haspopup="dialog" title={path || undefined} style={{ '--project-hue': stableProjectHue(path) } as CSSProperties} disabled={busy} onClick={onClick}
    className={`!flex !min-h-8 !min-w-0 !max-w-full !items-center !gap-2 !rounded-lg !border !px-2 !py-1.5 !text-whx-text ${typing ? "" : "!shadow-none"} focus-visible:!outline-whx-focus disabled:!opacity-50 ${typing ? projectTypingChrome : open ? '!border-whx-primary/25 !bg-whx-surface' : '!border-transparent !bg-transparent hover:!border-whx-border-soft hover:!bg-whx-hover'}`}>
    <span className="shrink-0 text-whx-primary"><Icon name="folder" size={15}/></span><span className="min-w-0 truncate text-whx-body font-semibold">{name}</span><span className="ml-1 shrink-0 text-whx-faint"><Icon name="chevron" size={11}/></span>
  </button>
}
