import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '../../../../types'
import { ComposerPanelControl } from '../../../chat/composer/frame'
import { TerminalWorkspace } from '../../../terminal'
import { HeightSplitter, PanelFrame, WidthSplitter, loadComposerPanels, saveComposerPanels, type ComposerPanels } from './layout'

/** Independent disclosure retains drafts and PTYs; both open panes share resizable geometry. */
export function ComposerTerminal({ session, children }: { session: Session; children: ReactNode }) {
  const [layout, setLayout] = useState(() => loadComposerPanels(session.project_path, session.id))
  const [error, setError] = useState('')
  const body = useRef<HTMLDivElement>(null)
  // Reconcile before committing children, so another project cannot acquire a PTY from the outgoing disclosure.
  if (layout.project !== session.project_path || layout.sessionId !== session.id) setLayout(loadComposerPanels(session.project_path, session.id))
  const update = (patch: Partial<ComposerPanels>) => {
    const next = { ...layout, ...patch }
    setLayout(next); saveComposerPanels(next)
  }
  const chatControl = useMemo(() => ({ collapsed: !layout.chatOpen, toggle: () => {
    const next = { ...layout, chatOpen: !layout.chatOpen }
    setLayout(next); saveComposerPanels(next)
  } }), [layout])
  const both = layout.chatOpen && layout.terminalOpen
  const any = layout.chatOpen || layout.terminalOpen
  return <div className="flex w-full min-w-0 flex-col px-3 pb-3 pt-2">
    {any && <HeightSplitter value={layout.height} onChange={(height) => update({ height })}/>}
    <div ref={body} data-composer-layout={both ? 'split' : layout.chatOpen ? 'chat' : layout.terminalOpen ? 'terminal' : 'collapsed'}
      className={`flex min-h-0 min-w-0 items-stretch ${both ? '' : 'gap-1.5'}`} style={{ height: any ? layout.height : 28 }}>
      <PanelFrame kind="chat" open={layout.chatOpen} width={layout.chatOpen ? both ? `0 0 calc(${layout.width}% - 6px)` : '1 1 0%' : any ? '0 0 28px' : '0 0 auto'}
        onToggle={chatControl.toggle} labelled={!any}>
        <ComposerPanelControl value={chatControl}>{children}</ComposerPanelControl>
      </PanelFrame>
      {both && <WidthSplitter container={body} value={layout.width} onChange={(width) => update({ width })}/>}
      <PanelFrame kind="terminal" open={layout.terminalOpen} width={layout.terminalOpen ? '1 1 0%' : any ? '0 0 28px' : '0 0 auto'}
        onToggle={() => update({ terminalOpen: !layout.terminalOpen, opened: true })} labelled={!any}>
        {(action) => <>
          {layout.opened && <TerminalWorkspace session={session} height={layout.height} visible={layout.terminalOpen} fill panelAction={action} onHeight={(height) => update({ height })} onError={setError}/>}
          {error && <div role="alert" className="text-whx-label text-whx-danger">{error}</div>}
        </>}
      </PanelFrame>
    </div>
  </div>
}
