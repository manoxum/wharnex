import { useEffect, useState } from 'react'
import type { CliUsageSnapshot } from '../../../lib/transport/http/api'
import { cacheState, formatCountdown, formatTokens } from '../../../lib/engine/usageMeters'
import { translate as uiText } from '../../../lib/workspace/localization'
import { Icon } from '../../presentation/chrome/Icon'
import { CLI_METER_CLASS } from './ContextIndicator'

/** Passive evidence from the native CLI. A countdown estimates expiry; a hit is a past observation. */
export function CacheIndicator({ usage, engine }: { usage: CliUsageSnapshot | null; engine: 'claude' | 'codex' }) {
  const [now, setNow] = useState(() => Date.now())
  // Fresh snapshots also account for wall time after a suspended tab.
  const cache = cacheState(usage, Math.max(now, Date.now()))
  const interval = cache.kind === 'warm' ? (cache.remainingMs < 600_000 ? 1000 : 15_000) : 0
  useEffect(() => {
    if (!interval) return
    const timer = window.setInterval(() => setNow(Date.now()), interval)
    return () => window.clearInterval(timer)
  }, [interval])
  const reused = Math.max(0, usage?.cache_read_tokens ?? 0)
  const percent = usage && usage.context_tokens > 0 ? Math.min(100, Math.round(reused / usage.context_tokens * 100)) : 0
  let label = uiText('Cache —')
  let title = uiText('Cache automático gerido pela CLI. A aguardar dados do primeiro pedido.')
  if (cache.kind === 'warm') {
    label = `~${formatCountdown(cache.remainingMs)}`
    title = `${uiText('Cache do prompt quente (estimativa): expira em')} ${formatCountdown(cache.remainingMs)}. ${uiText('Pedidos que reutilizam o cache renovam o prazo. Alterar o modelo ou o contexto pode invalidar o cache.')}`
  } else if (cache.kind === 'cold') {
    label = uiText('frio')
    title = uiText('Prazo estimado do cache terminado. O próximo pedido pode reprocessar o contexto e reconstruir o cache.')
  } else if (usage) {
    label = reused > 0 ? `${uiText('Cache')} ${percent}%` : uiText('Cache auto')
    title = `${uiText('Cache automático: tokens reutilizados no último pedido')}: ${formatTokens(reused)} (${percent}%). ${uiText('Prazo de expiração indisponível; isto não garante um cache quente agora.')}`
    if (engine === 'claude') title += ` ${uiText('A duração depende do plano e das definições do Claude Code.')}`
  }
  const tone = cache.kind === 'cold' ? '!text-whx-danger' : !usage ? 'text-whx-faint' : cache.kind === 'warm' && cache.remainingMs < 120_000 ? 'text-whx-warning' : 'text-whx-soft'
  return <span className={`${CLI_METER_CLASS} ${tone}`} role={cache.kind === 'warm' ? 'timer' : undefined}
    aria-label={uiText('Cache do prompt')} title={title}>
    <Icon name={cache.kind === 'cold' ? 'alert' : 'clock'} size={12}/>{label}
  </span>
}
