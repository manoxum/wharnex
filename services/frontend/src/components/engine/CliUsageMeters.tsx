import type { ReactNode } from 'react'
import { CliStatusOverflow, type StatusItem } from './activity/status'
import { CacheIndicator, ContextIndicator, Ring, CLI_METER_CLASS as chip, useSessionUsage } from './usage'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { contextState, formatTokens } from '../../lib/engine/usageMeters'
import { quotaWindowLabel, usageFreshness, useCliAccountUsage, displayPercent, formatReset, loadUsageView, type CliEngine, type CliUsage, type CliUsageLimit } from '../../lib/engine'

/**
 * Prompt-cache countdown and context usage of the chat's CLI session, read from the CLI's own session files.
 * The snapshot is refreshed every few seconds (and right after a turn ends); the countdown itself ticks locally.
 */
export function CliUsageMeters({ sessionId, engine, account, cliSessionId, working, onCompact, canCompact = false, controls }: { sessionId: string; engine: CliEngine; account?: string; cliSessionId?: string; working?: boolean; onCompact?: () => void; canCompact?: boolean; controls?: StatusItem[] }) {
  const usage = useSessionUsage(sessionId, engine, account, cliSessionId, working)
  const context = contextState(usage)
  const consumption = useCliAccountUsage(engine, account_(account), working)
  const accountMeter = consumption?.loggedIn ? <AccountConsumption engine={engine} usage={consumption}/> : null
  const cache = <CacheIndicator usage={engine === 'codex' && !cliSessionId ? null : usage} engine={engine}/>
  const contextMeter = context
    ? <ContextIndicator context={context} limitUsed={usage?.limit_used_percent} onCompact={onCompact} canCompact={canCompact}/>
    : engine === 'claude' ? <span className={`${chip} text-whx-faint`} role="meter" aria-label={uiText('Uso do contexto')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} title={uiText('Contexto usado: disponível depois da primeira resposta da CLI.')}>
        <Ring percent={0}/>0%
      </span> : null
  if (!controls) return <>{accountMeter}{cache}{contextMeter}</>
  const meters: StatusItem[] = []
  const add = (id: string, label: string, content: ReactNode) => { if (content) meters.push({ id, label, content }) }
  add('account', 'Consumo da conta', accountMeter)
  add('cache', 'Cache do prompt', cache)
  add('context', 'Uso do contexto', contextMeter)
  return <CliStatusOverflow items={[...meters, ...controls]}/>
}

const account_ = (account?: string) => account || 'default'


const tone = (limit: CliUsageLimit) => limit.usedPercent >= 90 ? 'text-whx-danger' : limit.usedPercent >= 70 ? 'text-whx-warning' : 'text-whx-text'

/** Codex publishes its 5-hour and weekly windows; Claude Code only exposes what was spent, so tokens are shown instead. */
function AccountConsumption({ engine, usage }: { engine: CliEngine; usage: CliUsage }) {
  const view = loadUsageView()
  const word = view === 'remaining' ? uiText('restante') : uiText('usado')
  const windows = [[uiText(quotaWindowLabel(usage.limits?.primary, 'primary').short), usage.limits?.primary], [uiText(quotaWindowLabel(usage.limits?.secondary, 'secondary').short), usage.limits?.secondary]] as const
  const shown = windows.filter((entry): entry is readonly [string, CliUsageLimit] => Boolean(entry[1]))
  if (engine === 'claude' || !shown.length) {
    return <span className={chip} aria-label={uiText('Consumo da conta')} title={`${uiText('Conta')} ${usage.accountId}${usage.plan ? ` · ${usage.plan.id}` : ''} · ${uiText('Últimas 5 horas')}: ${formatTokens(usage.last5h ?? 0)} · ${uiText('hoje')}: ${formatTokens(usage.today)} ${uiText('tokens')}`}>
      <Icon name="activity" size={12}/>{formatTokens(usage.last5h ?? 0)} <span className="text-whx-faint">5h</span> · {formatTokens(usage.today)} <span className="text-whx-faint">{uiText('hoje')}</span>
    </span>
  }
  return <span className={chip} aria-label={uiText('Consumo da conta')}
    data-usage-source={usage.limitsSource}
    title={`${usageFreshness(usage)}\n${shown.map(([name, limit]) => `${name}: ${Math.round(displayPercent(limit.usedPercent, view))}% ${word}${limit.resetsAt ? ` · ${formatReset(limit.resetsAt)}` : ''}`).join('\n')}`}>
    <Icon name="activity" size={12}/>
    {shown.map(([name, limit], index) => <span key={name} className={tone(limit)}>{index > 0 && <span className="mr-1.5 text-whx-faint">·</span>}<span className="text-whx-faint">{name}</span> {usage.limitsSource === 'recorded' ? '~' : ''}{Math.round(displayPercent(limit.usedPercent, view))}%</span>)}
  </span>
}
