import { accountDisplayName } from '../../../../lib/engine/profiles'
import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'
import { useState, type ReactNode } from 'react'
import type { CliAccountProfile, CliUsage } from '../../../../lib/engine'
import { Input, Button } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'
import { AccountList } from './AccountList'

type Props = {
  accounts: CliAccountProfile[]; usage: Record<string,CliUsage|undefined>; errors: Record<string,string|undefined>
  activeId?: string; selectedId?: string; available: boolean; onSelect: (id:string) => void
  actions: ReactNode; preferences: ReactNode; viewControls: ReactNode; children: ReactNode
}
export function AccountBrowser({ accounts,usage,errors,activeId,selectedId,available,onSelect,actions,preferences,viewControls,children }: Props) {
  const [query,setQuery] = useState('')
  const filtered = accounts.filter(account => accountDisplayName(account).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className="@container/accounts flex min-h-0 min-w-0 flex-1">
    <aside aria-label={uiText("Account list")} className={`flex min-h-0 min-w-0 flex-col overflow-hidden border-r border-whx-border-soft bg-whx-surface @min-[680px]:w-[248px] @min-[680px]:shrink-0 ${selectedId ? '@max-[679px]:hidden' : '@max-[679px]:flex-1'}`}>
      <div className="grid shrink-0 grid-cols-2 items-stretch gap-1.5 border-b border-whx-border-soft p-2 [&_button]:!min-h-8 [&_button]:!min-w-0 [&_button]:!gap-1.5 [&_button]:!px-1.5 [&_button]:!py-1 [&_button]:!text-whx-caption [&_button>svg]:shrink-0">{actions}</div>
      <div className="shrink-0 p-2"><Input className="!w-full" type="search" aria-label={uiText("Find account")} placeholder={uiText("Find an account…")} value={query} onChange={event => setQuery(event.target.value)}/></div>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-1.5 pt-0"><AccountList accounts={filtered} usage={usage} errors={errors} activeId={activeId} selectedId={selectedId} available={available} onSelect={onSelect}/>{!filtered.length && <p className="m-0 p-4 text-center text-whx-label text-whx-faint">{uiText("No matching accounts.")}</p>}</div>
      <footer className="grid max-h-[45%] shrink-0 gap-2 overflow-auto border-t border-whx-border-soft p-3"><span className="text-whx-caption text-whx-faint">{formatMessage('{count} / 8 profiles', { count: accounts.length })}</span><details><summary className="cursor-pointer text-whx-label text-whx-soft">{uiText("Account preferences")}</summary><div className="pt-3">{preferences}</div></details></footer>
    </aside>
    <section aria-label={uiText("Account details")} className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-whx-bg ${!selectedId ? '@max-[679px]:hidden' : ''}`}>
      {selectedId ? <>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-whx-border-soft bg-whx-surface p-2"><Button icon="arrow-left" className="@min-[680px]:!hidden" onClick={() => onSelect('')}>{uiText("All accounts")}</Button><span className="hidden px-2 text-whx-label text-whx-faint @min-[680px]:block">{uiText("Account details")}</span>{viewControls}</header>
        <div className="min-h-0 min-w-0 flex-1 overflow-auto px-5 py-4 [&>ul]:mx-auto [&>ul]:w-full [&>ul]:max-w-[960px]">{children}</div>
      </> : <div className="grid min-h-0 flex-1 content-center justify-items-center gap-3 p-6 text-center"><span className="grid size-11 place-items-center rounded-xl border border-whx-border-soft bg-whx-surface text-whx-faint"><Icon name="accounts" size={21}/></span><strong className="text-whx-body font-medium text-whx-text">{uiText("Select an account")}</strong><p className="m-0 max-w-64 text-whx-label leading-relaxed text-whx-faint">{uiText("Choose an account on the left to see its usage, login and settings.")}</p></div>}
    </section>
  </div>
}
