import { BrandMark } from './brand/BrandMark'
import { Icon } from '../presentation/chrome/Icon'
import type { PlannerEngine } from '../../lib/engine'

const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** Product marks identify connected CLIs; Wharnex keeps its own agent glyphs. */
export function EngineIcon({ engine, size = 14 }: { engine: PlannerEngine; size?: number }) {
  if (engine === 'manual') return <Icon name="clipboard" size={size}/>
  if (engine === 'whx') return <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="1.9" aria-hidden="true" {...stroke}>
    <path d="M12 2.5 20.5 7.25v9.5L12 21.5l-8.5-4.75v-9.5z"/><path d="m7.6 9.2 1.9 6 2.5-4.6 2.5 4.6 1.9-6"/>
  </svg>
  return <BrandMark brand={engine === 'codex' ? 'codex' : 'claude'} size={size}/>
}
