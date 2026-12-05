import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { EditorAssistantToolbar } from './EditorAssistantToolbar'
import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ReactNode } from 'react'
import { ControlPopover } from '../../../presentation/workbench'
import { useComposerDisclosure, ComposerFoldButton } from '../frame'

/** Icon-only actions stay quiet until hovered, so the labelled controls carry the toolbar. */
const GHOST = '[&>button:not([data-composer-meter])]:!size-8 [&>button:not([data-composer-meter])]:!min-w-8 [&>button:not([data-composer-meter])]:!rounded-md [&>button:not([data-composer-meter])]:!border-0 [&>button:not([data-composer-meter])]:!bg-transparent [&>button:not([data-composer-meter])]:!p-0 [&>button:not([data-composer-meter])]:!text-whx-soft [&>button:not([data-composer-meter])]:!shadow-none [&>button:not([data-composer-meter])]:hover:!bg-whx-muted [&>button:not([data-composer-meter])]:hover:!text-whx-text [&>button:not([data-composer-meter])[aria-pressed=true]]:!bg-whx-accent/15 [&>button:not([data-composer-meter])[aria-pressed=true]]:!text-whx-accent'

export type ComposerToolbarProps = {
  singleLine?: boolean; attachments: ReactNode; context?: ReactNode | ((close: () => void) => ReactNode); safety?: ReactNode; configuration?: ReactNode
  workflow?: ReactNode; status?: ReactNode; activity?: ReactNode; send: ReactNode; hint: ReactNode
}
export function ComposerToolbar(props: ComposerToolbarProps) {
  const { attachments, context, safety, configuration, workflow, status, activity, send, hint, singleLine = false } = props
  const compact = useEditorAssistant()
  const disclosure = useComposerDisclosure()
  if (compact) return <EditorAssistantToolbar {...props}/>
  const row = 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-2'
  const actions = 'composer-action-row flex min-w-0 flex-wrap items-center gap-1.5 flex-1'
  return <div className="composer-footer grid max-h-[calc(100%_-_3.25rem)] min-w-0 shrink-0 gap-1.5 overflow-y-auto [[data-collapsed=true]_&]:max-h-none border-t border-whx-border-soft bg-whx-side/60 px-3 py-2">
    <div className={row}>
      <div className={`${actions} [&>*]:shrink-0 ${GHOST}`} role="group" aria-label={uiText("Opções da próxima iteração")}>
        {attachments}
        {context && <ControlPopover label={uiText("Contexto e ferramentas")} icon="more-horizontal">{(close) => <div className="grid min-w-0 gap-2">{typeof context === 'function' ? context(close) : context}</div>}</ControlPopover>}
        {configuration && <div className={`flex min-w-0 !shrink flex-wrap items-center gap-1.5 [&>*]:max-w-full ${singleLine ? 'flex-1' : 'flex-none'}`} role="group" aria-label={uiText("Configuração da conversa")}>{configuration}</div>}
        {safety && <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={uiText("Segurança da execução")}>{safety}</div>}
        {workflow && <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={uiText("Execução e automação")}>{workflow}</div>}
        {activity}
      </div>
      <div className={`ml-auto flex items-center gap-1.5 ${singleLine ? 'min-w-0 shrink flex-wrap' : 'shrink-0'} ${GHOST}`}>
        <ComposerFoldButton/>
        {status && <div className={`flex items-center gap-1 ${singleLine ? 'min-w-0 flex-wrap' : ''} ${GHOST}`} tabIndex={singleLine ? 0 : undefined} role="group" aria-label={uiText("Consumo e estado")}>{status}</div>}
      <div className="shrink-0 [&>button]:!static [&>button]:!m-0 [&>button]:!grid [&>button]:!size-9 [&>button]:!min-w-9 [&>button]:!place-items-center [&>button]:!rounded-lg [&>button]:!border-0 [&>button]:!bg-whx-primary [&>button]:!p-0 [&>button]:!text-whx-on-primary [&>button]:!shadow-[0_4px_12px_color-mix(in_srgb,var(--theme-primary)_40%,transparent)] [&>button]:transition-transform [&>button]:hover:!scale-105 motion-reduce:[&>button]:transition-none [&>button]:focus-visible:!outline-whx-accent [&>button]:disabled:!opacity-40">{send}</div>
      </div>
    </div>
    {!disclosure?.collapsed && <div className="text-whx-caption leading-relaxed text-whx-faint">{hint}</div>}
  </div>
}
