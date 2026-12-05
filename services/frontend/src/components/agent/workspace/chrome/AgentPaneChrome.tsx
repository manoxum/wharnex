import { createPortal } from 'react-dom'
import { useEditorAssistant, useEditorAssistantOutlet } from '../../../presentation/workbench/assistant'
import type { ReactNode } from 'react'
import type { InspectorTab } from '../../../editor/inspector/Inspector'
import { Icon, type IconName } from '../../../presentation/chrome/Icon'
import { translate as uiText } from '../../../../lib/workspace/localization'

const pane = {
  chatgpt: { title: 'Engine', caption: 'ChatGPT incorporado', icon: 'chatgpt' },
  'direct-chatgpt': { title: 'ChatGPT', caption: 'Navegação direta', icon: 'chatgpt' },
  files: { title: 'Ficheiros', caption: '', icon: 'file' },
  plan: { title: 'Plano', caption: '', icon: 'plan' },
  terminal: { title: 'Execução', caption: '', icon: 'terminal' },
} satisfies Record<InspectorTab, { title: string; caption: string; icon: IconName }>

export function AgentPaneChrome({ conversations, compactConversations, tabs, inspectorTab, split }: {
  conversations: ReactNode; compactConversations?: ReactNode; tabs: ReactNode; inspectorTab: InspectorTab; split: boolean
}) {
  const compact = useEditorAssistant()
  const outlet = useEditorAssistantOutlet()
  const { title, caption, icon } = pane[inspectorTab]
  if (compact && outlet) return createPortal(<div data-editor-assistant-navigation className="flex min-w-0 items-center gap-1">{compactConversations || conversations}<div className="shrink-0">{tabs}</div></div>, outlet)
  if (compact) return <nav className="agent-chat-switcher !flex !h-9 !min-h-9 !min-w-0 !items-center !gap-1 !overflow-visible !rounded-none !border-0 !border-b !border-whx-border-soft !bg-whx-surface !px-2 !py-0 [&_.agent-chat-fixed-tools]:!hidden" aria-label="Assistant navigation">{compactConversations || conversations}<div className="flex min-w-0 shrink-0 items-center">{tabs}</div></nav>
  return <>
    <nav className={`agent-chat-switcher ${split ? 'min-[821px]:!col-start-1 min-[821px]:!col-end-2' : ''}`} aria-label="Conversas do Wharnex">
      {conversations}
    </nav>
    {split && <header className="col-start-3 row-start-1 flex min-h-0 min-w-0 items-center justify-between gap-2 overflow-hidden rounded-t-lg border border-whx-border-soft bg-whx-surface pl-3 max-[820px]:col-start-1 max-[820px]:row-start-auto max-[820px]:!contents" data-engine-pane-heading>
      <div className="flex min-w-0 items-center gap-2 max-[820px]:hidden">
        <Icon name={icon} size={16}/>
        <div className="min-w-0"><strong className="block truncate text-whx-body leading-tight text-whx-text">{uiText(title)}</strong>{caption && <small className="block truncate text-whx-caption text-whx-faint">{uiText(caption)}</small>}</div>
      </div>
      <div className="flex h-full min-w-0 items-center max-[820px]:hidden">{tabs}</div>
    </header>}
  </>
}
