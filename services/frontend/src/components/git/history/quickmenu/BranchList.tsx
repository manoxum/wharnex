import { useRef, useState } from 'react'
import type { GitBranch } from '../../../../types'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
export function BranchList({ branches, selected, disabled, onPick, onCopy }: { branches: GitBranch[]; selected: string; disabled: boolean; onPick: (name:string) => void; onCopy: (name:string) => Promise<void> }) {
  const [query,setQuery] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const visible = branches.filter(branch => branch.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className="grid min-w-0 gap-1 p-2">
    <div className="sticky top-0 z-10 bg-whx-popover pb-2"><label className="flex h-8 min-w-0 items-center gap-2 rounded-md border border-whx-border-soft bg-whx-surface px-2 focus-within:border-whx-primary"><Icon name="search" size={13}/><input autoFocus aria-label="Find branch" placeholder="Find branch…" value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();root.current?.querySelector<HTMLButtonElement>('[role=menuitem]:not(:disabled)')?.focus()}}} className="!h-full !w-0 !min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !text-whx-label !shadow-none !outline-none !ring-0 placeholder:text-whx-faint"/></label></div>
    <div ref={root} role="menu" aria-label="Branches disponíveis" onKeyDown={event=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return
      const items=[...(root.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]:not(:disabled)')||[])];const index=items.indexOf(document.activeElement as HTMLButtonElement)
      event.preventDefault();items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowUp'?-1:1)+items.length)%items.length]?.focus()
    }}>
      {[{label:'Locais',items:visible.filter(b=>!b.remote)},{label:'Remotas',items:visible.filter(b=>b.remote)}].filter(group=>group.items.length).map(group=><div key={group.label} className="grid gap-0.5 [&+div]:mt-2 [&+div]:border-t [&+div]:border-whx-border-soft [&+div]:pt-1">
        <div className="flex items-center justify-between px-2 py-1.5 text-whx-caption text-whx-faint"><span>{uiText(group.label)}</span><span className="font-mono">{group.items.length}</span></div>
        {group.items.map(item=><div key={item.name} className={`flex min-w-0 items-center rounded-md ${item.name===selected?'bg-whx-selection':'hover:bg-whx-hover'}`}>
          <button type="button" role="menuitem" disabled={disabled} aria-current={item.current?'true':undefined} onClick={()=>onPick(item.name)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 border-0 bg-transparent px-2 py-1.5 text-left text-whx-text focus-visible:outline-whx-focus">
            <span className="shrink-0 text-whx-faint"><Icon name="git" size={14}/></span><span className="grid min-w-0 flex-1 gap-0.5"><strong className="truncate text-whx-label font-medium" title={item.name}>{item.name}</strong><small className="truncate text-whx-caption text-whx-faint" title={item.subject}>{item.subject || item.commit_sha.slice(0,8)}</small></span>
            <span className="flex shrink-0 items-center gap-2 font-mono text-whx-caption text-whx-faint">{item.current&&<Icon name="check" size={13}/>} {item.ahead>0&&<span title={`${item.ahead} commit(s) para enviar`}>↑{item.ahead}</span>}{item.behind>0&&<span title={`${item.behind} commit(s) para receber`}>↓{item.behind}</span>}</span>
          </button>
          <button type="button" aria-label={`Copiar nome da branch ${item.name}`} onClick={()=>void onCopy(item.name)} className="mr-1 grid size-7 shrink-0 place-items-center rounded border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-hover focus-visible:outline-whx-focus"><Icon name="copy" size={12}/></button>
        </div>)}
      </div>)}
      {!visible.length&&<p className="m-0 p-5 text-center text-whx-label text-whx-faint">No matching branches.</p>}
    </div>
  </div>
}
