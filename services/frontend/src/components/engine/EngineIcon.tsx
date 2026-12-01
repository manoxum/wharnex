import { Icon } from '../presentation/chrome/Icon'
import type { PlannerEngine } from '../../lib/engine'

const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/**
 * Two icon families. Wharnex's own agents (whx, Manual) are free glyphs; CLI agents connected to a terminal
 * (Codex, Claude Code) sit inside a terminal-window frame, so they read as different at a glance.
 */
export function EngineIcon({ engine, size = 14 }: { engine: PlannerEngine; size?: number }) {
  if (engine === 'manual') return <Icon name="clipboard" size={size}/>
  if (engine === 'whx') return <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="1.9" aria-hidden="true" {...stroke}>
    <path d="M12 2.5 20.5 7.25v9.5L12 21.5l-8.5-4.75v-9.5z"/><path d="m7.6 9.2 1.9 6 2.5-4.6 2.5 4.6 1.9-6"/>
  </svg>
  const frame = <><rect x="2.5" y="3.5" width="19" height="17" rx="3.5"/><path d="M2.5 8.2h19" strokeWidth="1.4"/></>
  if (engine === 'codex') return <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="1.8" aria-hidden="true" {...stroke}>{frame}<path d="m7 12.2 2.8 2.3L7 16.8"/><path d="M12.2 17h4.3"/></svg>
  return <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="1.7" aria-hidden="true" {...stroke}>{frame}<path d="M12 10.4v6.8M8.6 11.6l6.8 4.4M15.4 11.6l-6.8 4.4"/></svg>
}
