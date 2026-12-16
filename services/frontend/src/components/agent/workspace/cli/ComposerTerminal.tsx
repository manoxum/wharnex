import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '../../../../types'
import { ComposerPanelControl } from '../../../chat/composer/frame'
import { TerminalWorkspace } from '../../../terminal'
import { HeightSplitter, PanelFrame, WidthSplitter, loadComposerPanels, saveComposerPanels, type ComposerPanels } from './layout'
import { useAssistantHeight } from './layout/useAssistantHeight'
import { TabBar, TabButton } from '../../../presentation/tabs'
import { translate as uiText } from '../../../../lib/workspace/localization'

/** Independent disclosure retains drafts and PTYs; both open panes share resizable geometry. */
export function ComposerTerminal({ session, children }: { session: Session; children: ReactNode }) {
  const compact = useEditorAssistant()
  const assistant = useAssistantHeight(compact)
  const [layout, setLayout] = useState(() => loadComposerPanels(session.project_path, session.id))
  // The side assistant shows one pane at a time; the Host terminal starts only when chosen.
  const [assistantView, setAssistantView] = useState<'chat' | 'terminal'>('chat')
  const compactTerminal = compact && assistantView === 'terminal'
  const hostWanted = (!compact && layout.opened) || compactTerminal
  const [hostOwner, setHostOwner] = useState(() => hostWanted ? session.id : '')
  if (hostWanted && hostOwner !== session.id) setHostOwner(session.id)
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
      setAssistantView('chat')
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
    {compact && <TabBar iconsOnly label={uiText('Assistant input')} className="mb-1 !inline-flex !w-max gap-0.5 self-start rounded-lg border border-whx-border-soft bg-whx-side/60 p-0.5">
      {(['chat', 'terminal'] as const).map((view) => {
        const selected = assistantView === view
        return <TabButton key={view} label={uiText(view === 'chat' ? 'Composer' : 'Terminal')} icon={view === 'chat' ? 'conversation' : 'terminal'} selected={selected} data-assistant-view={view}
          onClick={() => setAssistantView(view)}
          className={`!grid !size-6 !min-h-6 !place-items-center !rounded-md !border-0 !p-0 [&_[data-tab-measure]]:!hidden [&_[data-tab-label]]:!hidden motion-safe:active:[&_svg]:scale-90 ${selected ? '!bg-whx-surface !text-whx-primary !shadow-[0_1px_2px_var(--theme-shadow)]' : '!shadow-none !bg-transparent !text-whx-faint hover:!bg-whx-hover hover:!text-whx-text'}`}/>
      })}
    </TabBar>}
    {any && <HeightSplitter value={compact ? assistant.height : layout.height} min={compact ? assistant.min : undefined} max={compact ? assistant.max : undefined} onChange={(height) => compact ? assistant.resize(height) : update({ height })}/>}
    <div ref={body} data-composer-layout={compact ? 'assistant' : both ? 'split' : layout.chatOpen ? 'chat' : layout.terminalOpen ? 'terminal' : 'collapsed'}
      className={`flex min-h-0 min-w-0 items-stretch ${both ? '' : 'gap-1.5'}`} style={{ height: compact ? assistant.height : any ? layout.height : 28 }}>
      <div className={compactTerminal ? 'hidden' : 'contents'} aria-hidden={compactTerminal}>
      <PanelFrame plain={compact} kind="chat" open={compact || layout.chatOpen} width={compact ? '1 1 0%' : layout.chatOpen ? both ? `0 0 calc(${layout.width}% - 6px)` : '1 1 0%' : any ? '0 0 28px' : '0 0 auto'}
        onToggle={chatControl.toggle} labelled={!any}>
        <ComposerPanelControl value={chatControl}>{children}</ComposerPanelControl>
      </PanelFrame>
      </div>
      {both && <WidthSplitter container={body} value={layout.width} onChange={(width) => update({ width })}/>}
      <div className={compact && !compactTerminal ? 'hidden' : 'contents'} aria-hidden={compact && !compactTerminal}>
      <PanelFrame plain={compact} kind="terminal" open={compact || layout.terminalOpen} width={compact || layout.terminalOpen ? '1 1 0%' : any ? '0 0 28px' : '0 0 auto'}
        onToggle={() => update({ terminalOpen: !layout.terminalOpen, opened: true })} labelled={!any}>
        {(action) => <>
          {hostOwner === session.id && <TerminalWorkspace session={session} height={compact ? assistant.height : layout.height} visible={compact ? compactTerminal : layout.terminalOpen} fill panelAction={compact ? undefined : action} onHeight={(height) => compact ? assistant.resize(height) : update({ height })} onError={setError}/>}
          {error && <div role="alert" className="text-whx-label text-whx-danger">{error}</div>}
        </>}
      </PanelFrame>
      </div>
    </div>
  </div>
}
