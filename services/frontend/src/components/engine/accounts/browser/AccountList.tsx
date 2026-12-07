import { accountDisplayName } from '../../../../lib/engine/profiles'
import type { CliAccountProfile, CliUsage } from '../../../../lib/engine'
import { planLabel } from '../../../../lib/engine'
import { Icon } from '../../../presentation/chrome/Icon'
import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'

type Props = {
  accounts: CliAccountProfile[]; usage: Record<string, CliUsage | undefined>
  errors: Record<string, string | undefined>; activeId?: string; selectedId?: string; available?: boolean
  onSelect: (id: string) => void
}

export function AccountList({ accounts, usage, errors, activeId, selectedId, available=true, onSelect }: Props) {
  return <ul aria-label={uiText("Accounts")} className="m-0 grid list-none gap-2 p-0">
    {accounts.map(account => {
      const reading = usage[account.id]
      return <li key={account.id}>
        <button type="button" aria-label={formatMessage('{name}: details', { name: accountDisplayName(account) })} onClick={() => onSelect(account.id)} aria-current={selectedId===account.id?true:undefined}
          className={`!flex !w-full !min-w-0 !cursor-pointer !items-center !gap-2 !rounded-xl !border !border-solid !border-whx-border-soft !bg-whx-surface !px-3 !py-2.5 !text-left !shadow-none hover:!border-whx-accent/50 hover:!bg-whx-muted focus-visible:!outline focus-visible:!outline-whx-accent ${selectedId===account.id?'!border-whx-accent/50 !bg-whx-accent/10':''}`}>
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-whx-accent/10 text-whx-body font-semibold text-whx-accent">{accountDisplayName(account).slice(0, 2).toUpperCase()}</span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 flex-wrap items-center gap-2 text-whx-body font-semibold text-whx-text">
              <span className="truncate">{accountDisplayName(account)}</span>
              {activeId === account.id && <small className="rounded-full bg-whx-accent/15 px-2 py-0.5 text-whx-caption font-medium text-whx-accent">{uiText('In use')}</small>}
            </span>
            <span className={`block truncate text-whx-label ${errors[account.id] ? 'text-whx-danger' : 'text-whx-faint'}`}>
              {errors[account.id] ? uiText('Needs attention') : reading ? (reading.loggedIn ? uiText('Signed in') : uiText('Not signed in')) : available ? uiText('A verificar…') : uiText('Desktop required')}
            </span>
          </span>
          {reading?.plan && <span data-plan className="shrink-0 rounded-full border border-whx-border-soft px-2 py-1 text-whx-caption text-whx-soft">{planLabel(reading.plan)}</span>}
          <span className="shrink-0 text-whx-faint"><Icon name="chevron" size={16}/></span>
        </button>
      </li>
    })}
  </ul>
}
