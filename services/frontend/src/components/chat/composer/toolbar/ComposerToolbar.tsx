import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ReactNode } from 'react'
import { ControlPopover } from '../../../presentation/workbench'
import { useComposerDisclosure, ComposerFoldButton } from '../frame'

/** Icon-only actions stay quiet until hovered, so the labelled controls carry the toolbar. */
const GHOST = '[&>button:not([data-composer-meter])]:!size-8 [&>button:not([data-composer-meter])]:!min-w-8 [&>button:not([data-composer-meter])]:!rounded-lg [&>button:not([data-composer-meter])]:!border-0 [&>button:not([data-composer-meter])]:!bg-transparent [&>button:not([data-composer-meter])]:!p-0 [&>button:not([data-composer-meter])]:!text-whx-soft [&>button:not([data-composer-meter])]:!shadow-none [&>button:not([data-composer-meter])]:hover:!bg-whx-muted [&>button:not([data-composer-meter])]:hover:!text-whx-text [&>button:not([data-composer-meter])[aria-pressed=true]]:!bg-whx-accent/15 [&>button:not([data-composer-meter])[aria-pressed=true]]:!text-whx-accent'

export function ComposerToolbar({ attachments, context, safety, configuration, workflow, status, activity, send, hint, singleLine = false }: {
  singleLine?: boolean; attachments: ReactNode; context?: ReactNode | ((close: () => void) => ReactNode); safety?: ReactNode; configuration?: ReactNode
  workflow?: ReactNode; status?: ReactNode; activity?: ReactNode; send: ReactNode; hint: ReactNode
}) {
  const disclosure = useComposerDisclosure()
  const row = singleLine ? 'flex min-w-0 flex-nowrap items-center gap-x-3 gap-y-2' : 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2'
  const actions = singleLine ? 'composer-action-row flex min-w-0 flex-1 flex-nowrap items-center gap-1.5' : 'composer-action-row flex min-w-0 flex-1 flex-wrap items-center gap-1.5'
  return <div className="composer-footer grid min-w-0 shrink-0 gap-1.5 border-t border-whx-border-soft/60 px-3 pb-2 pt-2.5">
    <div className={row}>
      <div className={`${actions} [&>*]:shrink-0 ${GHOST}`} role="group" aria-label={uiText("Opções da próxima iteração")}>
        {attachments}
        {context && <ControlPopover label={uiText("Contexto e ferramentas")} icon="more-horizontal">{(close) => <div className="grid min-w-0 gap-2">{typeof context === 'function' ? context(close) : context}</div>}</ControlPopover>}
        {configuration && <div className={`flex min-w-0 !shrink flex-1 items-center gap-1.5 ${singleLine ? 'flex-nowrap overflow-x-auto' : 'flex-wrap'} [&>*]:shrink-0 ${GHOST}`} role="group" aria-label={uiText("Configuração da conversa")}>{configuration}</div>}
        {safety && <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={uiText("Segurança da execução")}>{safety}</div>}
        {workflow && <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={uiText("Execução e automação")}>{workflow}</div>}
        {activity}
      </div>
      <div className={`ml-auto flex items-center gap-1.5 ${singleLine ? 'min-w-0 shrink' : 'shrink-0'} ${GHOST}`}>
        <ComposerFoldButton/>
        {status && <div className={`flex items-center gap-1 ${singleLine ? 'min-w-0 overflow-x-auto [scrollbar-width:thin]' : ''} ${GHOST}`} tabIndex={singleLine ? 0 : undefined} role="group" aria-label={uiText("Consumo e estado")}>{status}</div>}
      <div className="shrink-0 [&>button]:!static [&>button]:!m-0 [&>button]:!grid [&>button]:!size-9 [&>button]:!min-w-9 [&>button]:!place-items-center [&>button]:!rounded-full [&>button]:!border-0 [&>button]:!bg-whx-accent [&>button]:!p-0 [&>button]:!text-[color:var(--theme-bg)] [&>button]:!shadow-[0_4px_12px_color-mix(in_srgb,var(--theme-accent,#4f8cff)_40%,transparent)] [&>button]:transition-transform [&>button]:hover:!scale-105 motion-reduce:[&>button]:transition-none [&>button]:focus-visible:!outline-whx-accent [&>button]:disabled:!opacity-40">{send}</div>
      </div>
    </div>
    {!disclosure?.collapsed && <div className="text-whx-caption leading-relaxed text-whx-faint">{hint}</div>}
  </div>
}
