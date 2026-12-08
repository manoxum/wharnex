import { useRef } from 'react'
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
  const root = useRef<HTMLUListElement>(null)
  return <ul ref={root} aria-label={uiText("Accounts")} className="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] list-none content-start gap-0.5 p-0">
    {accounts.map(account => {
      const reading = usage[account.id]
      return <li key={account.id} className="min-w-0">
        <button type="button" aria-label={formatMessage('{name}: details', { name: accountDisplayName(account) })} onClick={() => onSelect(account.id)} onKeyDown={event => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const index = accounts.findIndex(item => item.id === account.id)
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? accounts.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + accounts.length) % accounts.length
          onSelect(accounts[next].id)
          root.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
        }} aria-current={selectedId===account.id?true:undefined}
          className={`!relative !flex !w-full !min-w-0 !cursor-pointer !items-center !gap-2 !rounded-md !border-0 !px-2 !py-2 !text-left !shadow-none focus-visible:!outline-1 focus-visible:!outline-offset-[-1px] focus-visible:!outline-whx-focus ${selectedId === account.id ? '!bg-whx-selection !text-whx-text before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded before:bg-whx-accent' : '!bg-transparent !text-whx-soft hover:!bg-whx-hover'}`}>
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-accent/10 text-whx-caption font-semibold text-whx-accent">{accountDisplayName(account).slice(0, 2).toUpperCase()}</span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1 text-whx-label font-medium text-whx-text">
              <span className="min-w-0 flex-1 truncate">{accountDisplayName(account)}</span>
              {activeId === account.id && <small className="rounded-full bg-whx-accent/15 px-2 py-0.5 text-whx-caption font-medium text-whx-accent">{uiText('In use')}</small>}
            </span>
            <span className={`block truncate text-whx-caption ${errors[account.id] ? 'text-whx-danger' : 'text-whx-faint'}`}>
              {errors[account.id] ? uiText('Needs attention') : reading ? (reading.loggedIn ? uiText('Signed in') : uiText('Not signed in')) : available ? uiText('A verificar…') : uiText('Desktop required')}
            </span>
          </span>
          {reading?.plan && <span data-plan className="shrink-0 rounded-full border border-whx-border-soft px-1.5 py-0.5 text-whx-caption text-whx-soft">{planLabel(reading.plan)}</span>}
          <span className="shrink-0 text-whx-faint"><Icon name="chevron" size={12}/></span>
        </button>
      </li>
    })}
  </ul>
}
