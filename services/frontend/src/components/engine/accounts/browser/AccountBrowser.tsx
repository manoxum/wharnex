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
  const filtered = accounts.filter(account => account.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className="@container/accounts flex min-h-0 min-w-0 flex-1 gap-1 p-1">
    <aside aria-label="Account list" className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-whx-border-soft bg-whx-surface @min-[680px]:w-[300px] @min-[680px]:shrink-0 ${selectedId ? '@max-[679px]:hidden' : '@max-[679px]:flex-1'}`}>
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-whx-border-soft p-2 [&_button]:!px-2 [&_button]:!text-whx-caption">{actions}</div>
      <div className="shrink-0 p-2"><Input className="!w-full" type="search" aria-label="Find account" placeholder="Find an account…" value={query} onChange={event => setQuery(event.target.value)}/></div>
      <div className="min-h-0 flex-1 overflow-auto p-2 pt-0"><AccountList accounts={filtered} usage={usage} errors={errors} activeId={activeId} selectedId={selectedId} available={available} onSelect={onSelect}/>{!filtered.length && <p className="m-0 p-4 text-center text-whx-label text-whx-faint">No matching accounts.</p>}</div>
      <footer className="grid max-h-[45%] shrink-0 gap-2 overflow-auto border-t border-whx-border-soft p-3"><span className="text-whx-caption text-whx-faint">{accounts.length} / 8 profiles</span><details><summary className="cursor-pointer text-whx-label text-whx-soft">Account preferences</summary><div className="pt-3">{preferences}</div></details></footer>
    </aside>
    <section aria-label="Account details" className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-whx-border-soft bg-whx-bg ${!selectedId ? '@max-[679px]:hidden' : ''}`}>
      {selectedId ? <>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-whx-border-soft bg-whx-surface p-2"><Button icon="arrow-left" className="@min-[680px]:!hidden" onClick={() => onSelect('')}>All accounts</Button><span className="hidden px-2 text-whx-label text-whx-faint @min-[680px]:block">Account details</span>{viewControls}</header>
        <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>
      </> : <div className="grid min-h-0 flex-1 content-center justify-items-center gap-3 p-6 text-center"><span className="grid size-11 place-items-center rounded-xl border border-whx-border-soft bg-whx-surface text-whx-faint"><Icon name="accounts" size={21}/></span><strong className="text-whx-body font-medium text-whx-text">Select an account</strong><p className="m-0 max-w-64 text-whx-label leading-relaxed text-whx-faint">Choose an account on the left to see its usage, login and settings.</p></div>}
    </section>
  </div>
}
