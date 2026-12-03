import { translate as uiText } from '../../../lib/workspace/localization'
import { formatTokens, type ContextState } from '../../../lib/engine/usageMeters'

export const CLI_METER_CLASS = 'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-whx-muted/60 px-2 text-whx-label font-medium tabular-nums text-whx-soft'
const TONE = { ok: 'text-whx-soft', warn: 'text-whx-warning', high: 'text-whx-danger' } as const
export function Ring({ percent }: { percent: number }) {
  const radius = 6.5, length = 2 * Math.PI * radius
  return <svg aria-hidden="true" width="15" height="15" viewBox="0 0 18 18" className="shrink-0 -rotate-90">
    <circle cx="9" cy="9" r={radius} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5"/>
    <circle cx="9" cy="9" r={radius} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(percent / 100) * length} ${length}`}/>
  </svg>
}

export function ContextIndicator({ context, limitUsed, onCompact, canCompact }: {
  context: ContextState; limitUsed?: number; onCompact?: () => void; canCompact: boolean
}) {
  const meter = <span className={`${CLI_METER_CLASS} ${TONE[context.tone]}`} role="meter" aria-label={uiText('Uso do contexto')}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={context.percent}
    title={`${uiText('Contexto usado')}: ${formatTokens(context.used)} / ${formatTokens(context.window)} ${uiText('tokens')}${limitUsed ? ` · ${uiText('limite da conta')} ${Math.round(limitUsed)}%` : ''}`}>
    <Ring percent={context.percent}/>{context.percent}%
  </span>
  return onCompact ? <button type="button" data-composer-meter aria-label={uiText('Compactar contexto da CLI')}
    title={uiText(canCompact ? 'Compactar contexto da CLI (/compact)' : 'Aguarde a CLI ficar livre para compactar o contexto.')}
    disabled={!canCompact} onClick={onCompact}
    className="!inline-flex !w-auto !min-w-max !shrink-0 !cursor-pointer !items-center !rounded-md !border-0 !bg-transparent !p-0 hover:!bg-whx-hover focus-visible:outline-2 focus-visible:outline-whx-accent disabled:!cursor-default disabled:!opacity-100">
    {meter}
  </button> : meter
}
