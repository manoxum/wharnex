import { ContextIndicator, Ring, CLI_METER_CLASS as chip, useSessionUsage } from './usage'
import { useEffect, useState } from 'react'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { cacheState, contextState, formatCountdown, formatTokens } from '../../lib/engine/usageMeters'
import { quotaWindowLabel, usageFreshness, useCliAccountUsage, displayPercent, formatReset, loadUsageView, type CliEngine, type CliUsage, type CliUsageLimit } from '../../lib/engine'

/**
 * Prompt-cache countdown and context usage of the chat's CLI session, read from the CLI's own session files.
 * The snapshot is refreshed every few seconds (and right after a turn ends); the countdown itself ticks locally.
 */
export function CliUsageMeters({ sessionId, engine, account, cliSessionId, working, onCompact, canCompact = false }: { sessionId: string; engine: CliEngine; account?: string; cliSessionId?: string; working?: boolean; onCompact?: () => void; canCompact?: boolean }) {
  const usage = useSessionUsage(sessionId, engine, account, cliSessionId, working)
  const [now, setNow] = useState(() => Date.now())
  const cache = cacheState(usage, now)
  const context = contextState(usage)
  // A second-by-second tick only while the cache is close to expiring; otherwise a slow tick keeps the minutes right.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), cache.kind === 'warm' && cache.remainingMs < 600_000 ? 1_000 : 15_000)
    return () => window.clearInterval(timer)
  }, [cache.kind, cache.kind === 'warm' && cache.remainingMs < 600_000])
  const consumption = useCliAccountUsage(engine, account_(account), working)
  if (cache.kind === 'none' && !context && !consumption && engine !== 'claude') return null
  return <>
    {consumption?.loggedIn && <AccountConsumption engine={engine} usage={consumption}/>}
    {cache.kind !== 'none' && <span className={`${chip} ${cache.kind === 'cold' ? 'text-whx-faint' : cache.remainingMs < 120_000 ? 'text-whx-warning' : 'text-whx-soft'}`} role="timer" aria-label={uiText('Cache do prompt')}
      title={cache.kind === 'cold' ? uiText('Cache do prompt frio: o próximo pedido reprocessa o contexto inteiro (mais lento e mais caro).') : `${uiText('Cache do prompt quente: expira em')} ${formatCountdown(cache.remainingMs)}. ${uiText('Cada resposta da CLI renova-o.')}`}>
      <Icon name="clock" size={12}/>{cache.kind === 'cold' ? uiText('frio') : formatCountdown(cache.remainingMs)}
    </span>}
    {!context && engine === 'claude' && <span className={`${chip} text-whx-faint`} role="meter" aria-label={uiText('Uso do contexto')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} title={uiText('Contexto usado: disponível depois da primeira resposta da CLI.')}>
      <Ring percent={0}/>0%
    </span>}
    {context && <ContextIndicator context={context} limitUsed={usage?.limit_used_percent} onCompact={onCompact} canCompact={canCompact}/>}
  </>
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
