import { useRef, useState, type ReactNode } from 'react'
import type { Session } from '../../../../types'
import { WorkbenchTabs } from '../../../presentation/tabs'
import { TerminalWorkspace } from '../../../terminal'

const tabs = [{ id: 'chat', label: 'Chat', icon: 'chatgpt' }, { id: 'terminal', label: 'Terminal', icon: 'terminal' }, { id: 'both', label: 'Chat e terminal', icon: 'workspace' }] as const

/** The auxiliary human terminal stays mounted while the composer is visible. */
export function ComposerTerminal({ session, children }: { session: Session; children: ReactNode }) {
  const [selected, setSelected] = useState<'chat' | 'terminal' | 'both'>('chat')
  const [opened, setOpened] = useState(false)
  const [height, setHeight] = useState(300)
  const [error, setError] = useState('')
  const drag = useRef<{ id: number; y: number; height: number } | undefined>(undefined)
  const bound = (value: number) => Math.max(185, Math.min(Math.max(185, window.innerHeight * 0.65), Math.round(value)))
  return <div className="flex w-full min-w-0 flex-col">
    <WorkbenchTabs label="Composer e terminal" value={selected} items={tabs} onChange={(next) => { setSelected(next); if (next !== 'chat') setOpened(true) }}/>
    <div hidden={selected === 'terminal'} className={selected !== 'terminal' ? 'mx-auto flex w-full max-w-[880px] min-w-0 flex-col' : 'hidden'}>{children}</div>
    {opened && <div hidden={selected === 'chat'} className={selected !== 'chat' ? 'flex min-w-0 shrink-0 flex-col' : 'hidden'}>
      <div role="separator" aria-label="Redimensionar terminal auxiliar" aria-orientation="horizontal" tabIndex={0}
        aria-valuemin={185} aria-valuemax={Math.max(185, Math.round(window.innerHeight * 0.65))} aria-valuenow={height}
        className="relative z-20 h-3 shrink-0 cursor-row-resize touch-none select-none border-y border-whx-border-soft bg-whx-muted focus-visible:outline-2 focus-visible:outline-whx-accent after:absolute after:left-1/2 after:top-1 after:h-1 after:w-10 after:-translate-x-1/2 after:rounded-full after:bg-whx-faint"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          drag.current = { id: event.pointerId, y: event.clientY, height }
          event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault()
        }} onPointerMove={(event) => {
          const start = drag.current
          if (!start || start.id !== event.pointerId) return
          setHeight(bound(start.height + start.y - event.clientY)); event.preventDefault()
        }} onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          drag.current = undefined
        }} onPointerCancel={() => { drag.current = undefined }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault(); setHeight((current) => bound(current + (event.key === 'ArrowUp' ? 24 : -24)))
        }}/>
      <div className="flex min-h-0 shrink-0 flex-col" style={{ height }}>
      <TerminalWorkspace session={session} height={height} visible={selected !== 'chat'} fill onHeight={setHeight} onError={setError}/>
      {error && <div role="alert" className="text-whx-label text-whx-danger">{error}</div>}
      </div>
    </div>}
  </div>
}
