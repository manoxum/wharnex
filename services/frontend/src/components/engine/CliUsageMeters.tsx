import { useEffect, useState } from 'react'
import { api, type CliUsageSnapshot } from '../../lib/transport/http/api'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { cacheState, contextState, formatCountdown, formatTokens } from '../../lib/engine/usageMeters'
import { cliUsageAvailable, readCliUsage, displayPercent, formatReset, loadUsageView, type CliEngine, type CliUsage, type CliUsageLimit } from '../../lib/engine'

const chip = 'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-whx-label font-medium tabular-nums text-whx-soft'
/** A small ring beats a bar here: it reads at a glance and costs no width. */
function Ring({ percent }: { percent: number }) {
  const radius = 6.5
  const length = 2 * Math.PI * radius
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" className="shrink-0 -rotate-90">
    <circle cx="9" cy="9" r={radius} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5"/>
    <circle cx="9" cy="9" r={radius} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(percent / 100) * length} ${length}`}/>
  </svg>
}
const TONE = { ok: 'text-whx-soft', warn: 'text-whx-warning', high: 'text-whx-danger' } as const

/**
 * Prompt-cache countdown and context usage of the chat's CLI session, read from the CLI's own session files.
 * The snapshot is refreshed every few seconds (and right after a turn ends); the countdown itself ticks locally.
 */
export function CliUsageMeters({ sessionId, engine, account, cliSessionId, working }: { sessionId: string; engine: CliEngine; account?: string; cliSessionId?: string; working?: boolean }) {
  const [usage, setUsage] = useState<CliUsageSnapshot | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let alive = true
    setUsage(null)
    const load = () => { void api.cliUsage(sessionId, { engine, account, sessionId: cliSessionId }).then((result) => { if (alive) setUsage(result.usage) }).catch(() => undefined) }
    load()
    const timer = window.setInterval(load, working ? 5_000 : 15_000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [sessionId, engine, account, cliSessionId, working])
  const cache = cacheState(usage, now)
  const context = contextState(usage)
  // A second-by-second tick only while the cache is close to expiring; otherwise a slow tick keeps the minutes right.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), cache.kind === 'warm' && cache.remainingMs < 600_000 ? 1_000 : 15_000)
    return () => window.clearInterval(timer)
  }, [cache.kind, cache.kind === 'warm' && cache.remainingMs < 600_000])
  const consumption = useAccountUsage(engine, account_(account), working)
  if (cache.kind === 'none' && !context && !consumption && engine !== 'claude') return null
  return <>
    {consumption && <AccountConsumption engine={engine} usage={consumption}/>}
    {cache.kind !== 'none' && <span className={`${chip} ${cache.kind === 'cold' ? 'text-whx-faint' : cache.remainingMs < 120_000 ? 'text-whx-warning' : 'text-whx-soft'}`} role="timer" aria-label={uiText('Cache do prompt')}
      title={cache.kind === 'cold' ? uiText('Cache do prompt frio: o próximo pedido reprocessa o contexto inteiro (mais lento e mais caro).') : `${uiText('Cache do prompt quente: expira em')} ${formatCountdown(cache.remainingMs)}. ${uiText('Cada resposta da CLI renova-o.')}`}>
      <Icon name="clock" size={12}/>{cache.kind === 'cold' ? uiText('frio') : formatCountdown(cache.remainingMs)}
    </span>}
    {!context && engine === 'claude' && <span className={`${chip} text-whx-faint`} role="meter" aria-label={uiText('Uso do contexto')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} title={uiText('Contexto usado: disponível depois da primeira resposta da CLI.')}>
      <Ring percent={0}/>0%
    </span>}
    {context && <span className={`${chip} ${TONE[context.tone]}`} role="meter" aria-label={uiText('Uso do contexto')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={context.percent}
      title={`${uiText('Contexto usado')}: ${formatTokens(context.used)} / ${formatTokens(context.window)} ${uiText('tokens')}${usage?.limit_used_percent ? ` · ${uiText('limite da conta')} ${Math.round(usage.limit_used_percent)}%` : ''}`}>
      <Ring percent={context.percent}/>
      {context.percent}%
    </span>}
  </>
}

const account_ = (account?: string) => account || 'default'

/** The allowance of the account this chat runs on, read by the Desktop from the CLI's own records; refreshed after each turn. */
function useAccountUsage(engine: CliEngine, account: string, working?: boolean) {
  const [usage, setUsage] = useState<CliUsage | null>(null)
  useEffect(() => {
    if (!cliUsageAvailable()) return
    let alive = true
    setUsage(null)
    const load = () => { void readCliUsage(engine, account).then((result) => { if (alive) setUsage(result) }).catch(() => undefined) }
    load()
    const timer = window.setInterval(load, working ? 20_000 : 60_000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [engine, account, working])
  return usage?.loggedIn ? usage : null
}

const tone = (limit: CliUsageLimit) => limit.usedPercent >= 90 ? 'text-whx-danger' : limit.usedPercent >= 70 ? 'text-whx-warning' : 'text-whx-text'

/** Codex publishes its 5-hour and weekly windows; Claude Code only exposes what was spent, so tokens are shown instead. */
function AccountConsumption({ engine, usage }: { engine: CliEngine; usage: CliUsage }) {
  const view = loadUsageView()
  const word = view === 'remaining' ? uiText('restante') : uiText('usado')
  const windows = [[uiText('5h'), usage.limits?.primary], [uiText('sem'), usage.limits?.secondary]] as const
  const shown = windows.filter((entry): entry is readonly [string, CliUsageLimit] => Boolean(entry[1]))
  if (engine === 'claude' || !shown.length) {
    return <span className={chip} aria-label={uiText('Consumo da conta')} title={`${uiText('Conta')} ${usage.accountId}${usage.plan ? ` · ${usage.plan.id}` : ''} · ${uiText('Últimas 5 horas')}: ${formatTokens(usage.last5h ?? 0)} · ${uiText('hoje')}: ${formatTokens(usage.today)} ${uiText('tokens')}`}>
      <Icon name="activity" size={12}/>{formatTokens(usage.last5h ?? 0)} <span className="text-whx-faint">5h</span> · {formatTokens(usage.today)} <span className="text-whx-faint">{uiText('hoje')}</span>
    </span>
  }
  return <span className={chip} aria-label={uiText('Consumo da conta')}
    title={shown.map(([name, limit]) => `${name}: ${Math.round(displayPercent(limit.usedPercent, view))}% ${word}${limit.resetsAt ? ` · ${formatReset(limit.resetsAt)}` : ''}`).join('\n')}>
    <Icon name="activity" size={12}/>
    {shown.map(([name, limit], index) => <span key={name} className={tone(limit)}>{index > 0 && <span className="mr-1.5 text-whx-faint">·</span>}<span className="text-whx-faint">{name}</span> {Math.round(displayPercent(limit.usedPercent, view))}%</span>)}
  </span>
}
