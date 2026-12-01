import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ReactNode } from 'react'
import { ControlPopover } from '../../../presentation/workbench'

export function ComposerToolbar({ attachments, context, safety, configuration, workflow, activity, send, hint }: {
  attachments: ReactNode; context?: ReactNode | ((close: () => void) => ReactNode); safety?: ReactNode; configuration?: ReactNode
  workflow?: ReactNode; activity?: ReactNode; send: ReactNode; hint: ReactNode
}) {
  return <div className="composer-footer grid min-w-0 shrink-0 gap-1.5 border-t border-whx-border-soft/60 px-3 pb-2 pt-2">
    <div className="flex min-w-0 items-end gap-2">
      <div className="composer-action-row flex min-w-0 flex-1 flex-wrap items-center gap-1.5 [&>*]:shrink-0 [&>button]:!rounded-full [&>button]:!border [&>button]:!border-whx-border [&>button]:!bg-whx-muted [&>button]:!text-whx-text [&>button]:hover:!border-whx-accent/60" role="group" aria-label={uiText("Opções da próxima iteração")}>
        {configuration && <div className="flex min-w-0 flex-wrap items-center gap-1.5 [&>*]:shrink-0" role="group" aria-label={uiText("Configuração da conversa")}>{configuration}</div>}
        {configuration && <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-whx-border"/>}
        {attachments}
        {context && <ControlPopover label={uiText("Contexto e ferramentas")} icon="more-horizontal">{(close) => <div className="grid min-w-0 gap-2">{typeof context === 'function' ? context(close) : context}</div>}</ControlPopover>}
        {safety && <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={uiText("Segurança da execução")}>{safety}</div>}
        {workflow && <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={uiText("Execução e automação")}>{workflow}</div>}
        {activity}
      </div>
      <div className="shrink-0 [&>button]:!static [&>button]:!m-0 [&>button]:!grid [&>button]:!size-9 [&>button]:!min-w-9 [&>button]:!place-items-center [&>button]:!rounded-full [&>button]:!border-0 [&>button]:!bg-whx-accent [&>button]:!p-0 [&>button]:!text-[color:var(--theme-bg)] [&>button]:!shadow-[0_4px_12px_color-mix(in_srgb,var(--theme-accent,#4f8cff)_40%,transparent)] [&>button]:transition-transform [&>button]:hover:!scale-105 motion-reduce:[&>button]:transition-none [&>button]:focus-visible:!outline-whx-accent [&>button]:disabled:!opacity-40">{send}</div>
    </div>
    <div className="text-whx-caption leading-relaxed text-whx-faint">{hint}</div>
  </div>
}
