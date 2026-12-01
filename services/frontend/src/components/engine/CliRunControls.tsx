import { useEffect, useState } from 'react'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { IconButton } from '../presentation/workbench/controls'
import type { CliHold } from '../../lib/engine'

const clock = (at: number) => new Date(at).toLocaleString(undefined, { hour: '2-digit', minute: '2-digit', ...(at - Date.now() > 20 * 3_600_000 ? { weekday: 'short', day: 'numeric', month: 'short' } : {}) })
const remaining = (ms: number) => {
  const minutes = Math.max(0, Math.ceil(ms / 60_000))
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`
}

/** Pause the CLI's current turn, or resume it. Hidden while a usage limit holds the chat (the banner owns that case). */
export function CliPauseControl({ hold, onPause, onResume }: { hold?: CliHold; onPause?: () => void; onResume?: () => void }) {
  if (hold?.kind === 'limit') return null
  if (hold?.kind === 'paused') return <button type="button" onClick={onResume} title={uiText('Retomar a CLI de onde parou')}
    className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-whx-accent bg-whx-accent px-2.5 text-whx-label font-medium text-[color:var(--theme-bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-whx-accent"><Icon name="play" size={12}/>{uiText('Retomar')}</button>
  return <IconButton label={uiText('Pausar a CLI')} icon="pause" disabled={!onPause} onClick={onPause} title={uiText('Interrompe o turno atual da CLI. Pode retomar depois.')}/>
}

/** Shown above the composer when the CLI stopped for lack of usage allowance: resume now, or have Wharnex resume when it returns. */
export function CliLimitBanner({ hold, auto, onResume, onAuto }: { hold: Extract<CliHold, { kind: 'limit' }>; auto: boolean; onResume?: () => void; onAuto?: (enabled: boolean) => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer) }, [])
  const left = hold.resetAt ? hold.resetAt - now : undefined
  const back = left !== undefined && left <= 0
  return <div role="status" className="mx-3 mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-whx-warning/40 bg-whx-warning/10 px-2.5 py-1.5 text-whx-label text-whx-warning">
    <Icon name="alert" size={14}/>
    <span className="min-w-0 flex-1" title={hold.message}>
      <strong className="font-semibold">{uiText('Limite de uso atingido')}</strong>
      {' · '}{hold.resetAt ? (back ? uiText('já deve estar disponível') : `${uiText('repõe às')} ${clock(hold.resetAt)} (${uiText('em')} ${remaining(left!)})`) : uiText('a CLI não indicou quando repõe')}
    </span>
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-whx-soft" title={uiText(hold.resetAt ? 'Retoma sozinho quando o limite repuser (com a aplicação aberta).' : 'Sem hora indicada, tenta retomar de 20 em 20 minutos (com a aplicação aberta).')}>
      <input type="checkbox" checked={auto} onChange={(event) => onAuto?.(event.target.checked)} className="size-3.5 accent-[var(--whx-accent,currentColor)]"/>
      {uiText('Retomar automaticamente')}
    </label>
    <button type="button" onClick={onResume} className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md border border-whx-warning/50 bg-whx-surface px-2 font-medium text-whx-text hover:border-whx-warning focus-visible:outline focus-visible:outline-2 focus-visible:outline-whx-accent"><Icon name="play" size={12}/>{uiText('Retomar agora')}</button>
  </div>
}
