import type { ComponentProps } from 'react'
import type { CliEngine, CliHold } from '../../../lib/engine'
import { useCliAccountUsage } from '../../../lib/engine/consumption'
import { CliLimitBanner } from '../CliRunControls'
import { cliHoldForAccount } from '../../../lib/engine/holds'

export function ScopedLimitBanner({ engine, accountId = 'default', hold, ...props }: Omit<ComponentProps<typeof CliLimitBanner>, 'hold'> & { engine: CliEngine; accountId?: string; hold?: CliHold }) {
  const usage = useCliAccountUsage(engine, accountId)
  const scoped = cliHoldForAccount(hold, engine, accountId, usage)
  return scoped?.kind === 'limit' ? <CliLimitBanner {...props} hold={scoped}/> : null
}
