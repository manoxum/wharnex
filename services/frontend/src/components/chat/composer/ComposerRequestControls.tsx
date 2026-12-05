import { translate as uiText } from '../../../lib/workspace/localization'
import type { AutomationMode, ChatRequestMode, ChatTransportMode, ContextMode, EffortLevel, ReasoningEffort } from '../../../types'
import { Icon } from '../../presentation/chrome/Icon'
import { IconButton, Select } from '../../presentation/workbench'
import { ComposerContextModeControl } from './ComposerContextModeControl'
import { ComposerReasoningControl } from './choices'
import { ComposerExecutionOptions } from './options'

export type ComposerRequestControlsProps = {
  automationMode: AutomationMode
  effortLevel: EffortLevel
  reasoningEffort: ReasoningEffort
  contextMode: ContextMode
  chatTransportMode: ChatTransportMode
  showChatGPTTransport?: boolean
  busy?: boolean
  onAutomationMode?: (mode: AutomationMode) => void
  onEffortLevel?: (level: EffortLevel) => void
  onReasoningEffort?: (effort: ReasoningEffort) => void
  onContextMode?: (mode: ContextMode) => void
  onChatTransportMode?: (mode: ChatTransportMode) => void
  progressive?: boolean
}

const modeGroup = 'inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-whx-border-soft bg-whx-bg p-1'
const modeAction = '!inline-flex !min-h-8 !w-auto !items-center !gap-1.5 !rounded-md !border-0 !bg-transparent !px-2 !py-1 !text-whx-caption !text-whx-faint !shadow-none hover:!bg-whx-hover aria-pressed:!bg-whx-primary-soft aria-pressed:!text-whx-primary focus-visible:!outline-whx-focus disabled:!opacity-40 after:content-[attr(aria-label)]'

export function ComposerRequestControls({
  automationMode,
  effortLevel,
  reasoningEffort,
  contextMode,
  chatTransportMode,
  showChatGPTTransport = true,
  busy = false,
  onAutomationMode,
  onEffortLevel,
  onReasoningEffort,
  onContextMode,
  onChatTransportMode,
  progressive = false,
}: ComposerRequestControlsProps) {
  if (progressive) return <>
    <ComposerContextModeControl mode={contextMode} disabled={busy} onChange={onContextMode}/>
    <ComposerReasoningControl value={reasoningEffort} disabled={busy} onChange={onReasoningEffort}/>
    <ComposerExecutionOptions automationMode={automationMode} effortLevel={effortLevel} reasoningEffort={reasoningEffort} contextMode={contextMode} chatTransportMode={chatTransportMode} busy={busy} onAutomationMode={onAutomationMode} onEffortLevel={onEffortLevel} onChatTransportMode={onChatTransportMode} showChatGPTTransport={showChatGPTTransport}/>
  </>
  return <>
    <label className="inline-flex items-center gap-2 text-whx-caption text-whx-faint"><span>{uiText('Execução')}</span>
      <Select aria-label={uiText('Automação de execução')} value={automationMode} disabled={busy || !onAutomationMode} onChange={(event) => onAutomationMode?.(event.target.value as AutomationMode)} className="!min-h-8 !px-2 !py-1">
        <option value="manual" title={uiText('Manual · executar e aplicar mudanças apenas por ação explícita')}>Manual</option>
        <option value="auto" title={uiText('Auto · mudanças válidas seguem Protected e são aplicadas após verificação')}>Auto</option>
        <option value="auto_approve" title={uiText('Auto + Aprovar · mudanças permitidas seguem Protected e aprovações de execução elegíveis são concedidas automaticamente; reinício de auto-evolução continua explícito')}>{uiText('Auto + Aprovar')}</option>
      </Select>
    </label>
    <label className="inline-flex items-center gap-2 text-whx-caption text-whx-faint" title={uiText("Nível de esforço · limita tentativas automáticas de resolução; após aplicar com sucesso no host, a Main Request termina")}>
      <span>{uiText("Esforço")}</span>
      <Select className="!min-h-8 !px-2 !py-1" aria-label={uiText("Nível de esforço")} value={effortLevel} disabled={busy || !onEffortLevel} onChange={(event) => onEffortLevel?.(event.target.value as EffortLevel)}>
        <option value="low">Low · 3</option>
        <option value="medium">Medium · 8</option>
        <option value="high">High · 15</option>
        <option value="extra_high">Extra High · 20</option>
        <option value="max">Max · 30</option>
        <option value="ultra">Ultra · 50</option>
        <option value="loop">Loop · ∞</option>
      </Select>
    </label>
    <ComposerContextModeControl mode={contextMode} disabled={busy} onChange={onContextMode} />
    <ComposerReasoningControl value={reasoningEffort} disabled={busy} onChange={onReasoningEffort} />
    {showChatGPTTransport && <span className={modeGroup} role="group" aria-label={uiText("Transporte com o ChatGPT")}>
      <button type="button" className={modeAction} disabled={busy || !onChatTransportMode} aria-pressed={chatTransportMode === 'scraper'} aria-label="Scraper" title={uiText("Scraper · o Wharnex interage diretamente com o ChatGPT")} onClick={() => onChatTransportMode?.('scraper')}><Icon name="chatgpt" size={12}/></button>
      <button type="button" className={modeAction} disabled={busy || !onChatTransportMode} aria-pressed={chatTransportMode === 'manual'} aria-label={uiText("Manual (transporte)")} title={uiText("Manual · copie o prompt e entregue o bundle de resposta manualmente")} onClick={() => onChatTransportMode?.('manual')}><Icon name="clipboard" size={12}/></button>
    </span>}
  </>
}

export function ComposerPlanFirstControl({ requestMode, disabled = false, onRequestMode }: {
  requestMode: ChatRequestMode
  disabled?: boolean
  onRequestMode?: (mode: ChatRequestMode) => void
}) {
  return <IconButton label={uiText("Planificar antes de alterar")} icon="plan" tone={requestMode === 'plan_first' ? 'neutral' : 'quiet'}
    disabled={disabled} aria-pressed={requestMode === 'plan_first'}
    title={requestMode === 'plan_first' ? uiText("Plan first ativo · o Wharnex pedirá uma proposta e aguardará aprovação") : uiText("Planificar antes de alterar")}
    onClick={() => onRequestMode?.(requestMode === 'plan_first' ? 'direct' : 'plan_first')}/>
}
