import type { CliEngine } from '../contracts'
import type { CliUsage, CliUsageLimit } from '../consumption/usage'
import { formatReset, readCliUsage } from '../consumption/usage'
import { accountPriorities } from './priorities'
import { loadCliAccounts } from './registry'

const ENGINE_NAME: Record<CliEngine, string> = { codex: 'Codex', claude: 'Claude Code' }
const GENERIC = 'Nenhuma conta tem cota recente elegível. Escolha uma conta manualmente num chat existente ou atualize o consumo.'

/** When the account is usable again: the latest reset among the windows that currently exclude it. */
function availableAt(usage: CliUsage, now: number): number | undefined {
  const blocking = [usage.limits?.primary, usage.limits?.secondary].filter((window): window is CliUsageLimit =>
    Boolean(window?.resetsAt && window.resetsAt * 1000 > now && (window.usedPercent >= 100 || (window.windowMinutes === 10080 && window.usedPercent > 95))))
  return blocking.length ? Math.max(...blocking.map((window) => window.resetsAt!)) : undefined
}

/**
 * Explains why a new chat found no eligible account, naming the engine and what the operator can act on:
 * no signed-in account, or the account that regains quota first. Unknown readings keep the generic advice.
 */
export async function noEligibleAccountMessage(engine: CliEngine, read = readCliUsage, now = Date.now()): Promise<string> {
  const ids = accountPriorities(engine)
  const usage = await Promise.allSettled(ids.map((id) => read(engine, id)))
  const signedIn = ids.flatMap((id, index) => {
    const result = usage[index]
    return result.status === 'fulfilled' && result.value.loggedIn ? [{ id, usage: result.value }] : []
  })
  const name = ENGINE_NAME[engine]
  if (usage.length && usage.every((result) => result.status === 'fulfilled') && !signedIn.length) {
    return `Nenhuma conta ${name} tem sessão iniciada. Inicie sessão numa conta em Contas CLI.`
  }
  // A signed-in account with no known blocking window has an unknown or unreadable quota: keep the generic advice.
  const waits = signedIn.map(({ id, usage: value }) => ({ id, at: availableAt(value, now) }))
  if (!waits.length || waits.some((entry) => entry.at === undefined)) return GENERIC
  const next = waits.sort((left, right) => left.at! - right.at!)[0]
  const label = loadCliAccounts(engine).find((account) => account.id === next.id)?.label ?? next.id
  return `Todas as contas ${name} com sessão iniciada estão sem cota disponível. A primeira a recuperar é «${label}», que ${formatReset(next.at!, now)}. Use outra engine ou aguarde.`
}
