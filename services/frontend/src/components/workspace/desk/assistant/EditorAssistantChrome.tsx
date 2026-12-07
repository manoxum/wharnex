import { translate as uiText } from '../../../../lib/workspace/localization'
import type { Ref } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'
import { AssistantActivityMark } from '../../../presentation/workbench/assistant'
import { IconButton } from '../../../presentation/workbench'
export function EditorAssistantHeader({ onHide, outletRef }: { onHide: () => void; outletRef: Ref<HTMLDivElement> }) {
  return <header className="flex h-9 shrink-0 items-center gap-2 border-b border-whx-border-soft bg-whx-surface px-2.5">
    <Icon name="conversation" size={16}/><div className="flex min-w-0 flex-1 items-center has-[[data-editor-assistant-navigation]]:[&>.assistant-heading]:hidden"><span className="assistant-heading min-w-0 flex-1 truncate text-whx-label font-medium">{uiText("Assistant")}</span><div ref={outletRef} className="min-w-0 flex-1 empty:hidden"/></div>
    <IconButton icon="chevron-right" label={uiText("Hide assistant")} title={uiText("Hide assistant")} className="!size-7 !min-h-7 !rounded-lg !border-0 !bg-transparent !p-0 !text-whx-faint !shadow-none hover:!bg-whx-hover hover:!text-whx-text motion-safe:[&_svg]:transition-transform motion-safe:active:[&_svg]:scale-85" onClick={onHide}/>
  </header>
}
export function EditorAssistantLauncher({ onShow }: { onShow: () => void }) {
  return <div className="absolute bottom-3 right-3 z-10">
    <IconButton icon="conversation" label={uiText("Show assistant")} onClick={onShow} className="!size-9 !min-h-9 !rounded-xl !border !border-whx-border !bg-whx-surface !p-0 !text-whx-primary !shadow-md hover:!bg-whx-hover motion-safe:[&>svg]:transition-transform motion-safe:active:[&>svg]:scale-85"/>
    <AssistantActivityMark/>
  </div>
}
