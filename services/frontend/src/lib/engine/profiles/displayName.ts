import { formatMessage, translate } from '../../workspace/localization'
import type { CliAccountProfile } from './registry'

/** Recognise shipped generated labels without rewriting persisted profile names. */
export function accountDisplayName(account: CliAccountProfile) {
  if (account.id === 'default' && (account.label === 'Predefinida' || account.label === 'Default')) return translate('Default')
  const suffix = account.id.slice(8, 16)
  if (account.id.startsWith('account-') && account.label === `Conta ${suffix}`) {
    return formatMessage('Account {id}', { id: suffix })
  }
  return account.label
}
