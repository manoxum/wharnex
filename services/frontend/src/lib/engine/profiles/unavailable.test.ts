import { afterEach, expect, it } from 'vitest'
import type { CliUsage } from '../consumption/usage'
import { addCliAccount, renameCliAccount } from './registry'
import { saveAccountPriorities } from './priorities'
import { noEligibleAccountMessage } from './unavailable'

const now = Date.UTC(2026, 11, 4, 12, 0)
const seconds = (minutes: number) => now / 1000 + minutes * 60
afterEach(() => localStorage.clear())

function accounts() {
  const second = addCliAccount('codex', 'Trabalho')[1].id
  renameCliAccount('codex', 'default', 'Pessoal')
  saveAccountPriorities('codex', ['default', second])
  return second
}

it('names the engine and the account that regains quota first when every signed-in account is exhausted', async () => {
  const second = accounts()
  const read = async (_engine: unknown, id: string) => ({ loggedIn: true, limitsObservedAt: now, limits: id === second
    ? { primary: { usedPercent: 100, windowMinutes: 300, resetsAt: seconds(45) }, secondary: { usedPercent: 75, windowMinutes: 10080, resetsAt: seconds(8000) } }
    : { primary: { usedPercent: 100, windowMinutes: 10080, resetsAt: seconds(8500) }, secondary: null } } as CliUsage)
  expect(await noEligibleAccountMessage('codex', read, now)).toBe(
    'Todas as contas Codex com sessão iniciada estão sem cota disponível. A primeira a recuperar é «Trabalho», que repõe em 45 min. Use outra engine ou aguarde.')
})

it('asks for a sign-in when no account has one, and keeps generic advice for unknown readings', async () => {
  accounts()
  const signedOut = async () => ({ loggedIn: false } as CliUsage)
  expect(await noEligibleAccountMessage('codex', signedOut, now)).toBe('Nenhuma conta Codex tem sessão iniciada. Inicie sessão numa conta em Contas CLI.')
  const unknown = async () => ({ loggedIn: true } as CliUsage)
  expect(await noEligibleAccountMessage('codex', unknown, now)).toMatch(/^Nenhuma conta tem cota recente elegível/)
  const failing = async () => { throw new Error('IPC indisponível') }
  expect(await noEligibleAccountMessage('codex', failing, now)).toMatch(/^Nenhuma conta tem cota recente elegível/)
})
