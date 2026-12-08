import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '../../../../types'
import { ComposerPanelControl } from '../../../chat/composer/frame'
import { TerminalWorkspace } from '../../../terminal'
import { HeightSplitter, PanelFrame, WidthSplitter, loadComposerPanels, saveComposerPanels, type ComposerPanels } from './layout'
import { useAssistantHeight } from './layout/useAssistantHeight'

/** Independent disclosure retains drafts and PTYs; both open panes share resizable geometry. */
export function ComposerTerminal({ session, children }: { session: Session; children: ReactNode }) {
  const compact = useEditorAssistant()
  const assistant = useAssistantHeight(compact)
  const [layout, setLayout] = useState(() => loadComposerPanels(session.project_path, session.id))
  const [hostOwner, setHostOwner] = useState(() => !compact && layout.opened ? session.id : '')
  if (!compact && layout.opened && hostOwner !== session.id) setHostOwner(session.id)
  const [error, setError] = useState('')
  const body = useRef<HTMLDivElement>(null)
  // Reconcile before committing children, so another project cannot acquire a PTY from the outgoing disclosure.
  if (layout.project !== session.project_path || layout.sessionId !== session.id) setLayout(loadComposerPanels(session.project_path, session.id))
  const update = (patch: Partial<ComposerPanels>) => {
    const next = { ...layout, ...patch }
    setLayout(next); saveComposerPanels(next)
  }
  useEffect(() => {
    const empty = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== session.project_path) return
      setLayout(current => {
        const next = { ...current, terminalOpen: false }
        saveComposerPanels(next)
        return next
      })
    }
    window.addEventListener('wharnex:terminal-workspace-empty', empty)
    return () => window.removeEventListener('wharnex:terminal-workspace-empty', empty)
  }, [session.project_path])
  const chatControl = useMemo(() => ({ collapsed: compact ? false : !layout.chatOpen, toggle: () => {
    if (compact) return
    const next = { ...layout, chatOpen: !layout.chatOpen }
    setLayout(next); saveComposerPanels(next)
  } }), [layout, compact])
  const both = !compact && layout.chatOpen && layout.terminalOpen
  const any = compact || layout.chatOpen || layout.terminalOpen
  return <div ref={assistant.root} className={`flex w-full min-w-0 shrink-0 flex-col ${compact ? 'px-2 pb-2 pt-0' : 'px-3 pb-3 pt-2'}`}>
    {any && <HeightSplitter value={compact ? assistant.height : layout.height} min={compact ? assistant.min : undefined} max={compact ? assistant.max : undefined} onChange={(height) => compact ? assistant.resize(height) : update({ height })}/>}
    <div ref={body} data-composer-layout={compact ? 'assistant' : both ? 'split' : layout.chatOpen ? 'chat' : layout.terminalOpen ? 'terminal' : 'collapsed'}
      className={`flex min-h-0 min-w-0 items-stretch ${both ? '' : 'gap-1.5'}`} style={{ height: compact ? assistant.height : any ? layout.height : 28 }}>
      <PanelFrame plain={compact} kind="chat" open={compact || layout.chatOpen} width={compact ? '1 1 0%' : layout.chatOpen ? both ? `0 0 calc(${layout.width}% - 6px)` : '1 1 0%' : any ? '0 0 28px' : '0 0 auto'}
        onToggle={chatControl.toggle} labelled={!any}>
        <ComposerPanelControl value={chatControl}>{children}</ComposerPanelControl>
      </PanelFrame>
      {both && <WidthSplitter container={body} value={layout.width} onChange={(width) => update({ width })}/>}
      <div className={compact ? 'hidden' : 'contents'} aria-hidden={compact}>
      <PanelFrame kind="terminal" open={layout.terminalOpen} width={layout.terminalOpen ? '1 1 0%' : any ? '0 0 28px' : '0 0 auto'}
        onToggle={() => update({ terminalOpen: !layout.terminalOpen, opened: true })} labelled={!any}>
        {(action) => <>
          {layout.opened && hostOwner === session.id && <TerminalWorkspace session={session} height={layout.height} visible={!compact && layout.terminalOpen} fill panelAction={action} onHeight={(height) => update({ height })} onError={setError}/>}
          {error && <div role="alert" className="text-whx-label text-whx-danger">{error}</div>}
        </>}
      </PanelFrame>
      </div>
    </div>
  </div>
}
