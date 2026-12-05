import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ComponentProps } from 'react'
import { ContextInspector } from '../../../editor/inspector/ContextInspector'
import { ContextSettingsState, SettingsPage } from '../presentation'
import { ContextSettings } from './ContextSettings'

export function ProjectContextPage({ settings, inventory, error, onRetry }: {
  settings: ComponentProps<typeof ContextSettings>
  inventory?: ComponentProps<typeof ContextInspector>
  error?: string
  onRetry: () => void
}) {
  return <SettingsPage title={uiText("Contexto do projeto")} description={uiText("Consulte os ficheiros, pastas e regras do contexto enviado com os pedidos do projeto.")}>
    {inventory ? <ContextInspector {...inventory}/> : <ContextSettingsState snapshot error={error} onRetry={onRetry}/>}
    <details className="rounded-lg border border-whx-border-soft bg-whx-surface">
      <summary className="cursor-pointer px-4 py-3 text-whx-body font-semibold text-whx-text focus-visible:outline-whx-focus">{uiText("Configuração fina")}</summary>
      <ContextSettings {...settings}/>
    </details>
  </SettingsPage>
}
