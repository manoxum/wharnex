import { useEffect, useState, type FormEvent } from 'react'
import { Button, Field, IconButton, Input, Select } from '../../../../presentation/workbench'
import { WorkbenchTabs } from '../../../../presentation/tabs'
import { Icon } from '../../../../presentation/chrome/Icon'
import { LocationField } from './LocationField'
import { projectLaunch, type GitAccount, type GitRepository } from './api'

type Props = { parent: string; onBrowse: () => void; busy: boolean; onClone: (url: string, parent: string, directory: string) => Promise<void>; onStart: (path: string) => Promise<void> }
export function CloneProject({ parent, onBrowse, busy, onClone, onStart }: Props) {
  const [source, setSource] = useState<'account' | 'url'>('account')
  const [accounts, setAccounts] = useState<GitAccount[]>([])
  const [accountKey, setAccountKey] = useState('')
  const [repositories, setRepositories] = useState<GitRepository[]>([])
  const [url, setURL] = useState('')
  const [directory, setDirectory] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [cloning, setCloning] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [accountRevision, setAccountRevision] = useState(0)
  const account = accounts.find(item => key(item) === accountKey)
  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    projectLaunch.accounts().then(result => {
      if (!alive) return
      setAccounts(result.accounts)
      const initial = result.accounts.find(item => item.active && item.state === 'success') || result.accounts.find(item => item.state === 'success')
      setAccountKey(initial ? key(initial) : '')
    }).catch(reason => { if (alive) setError(message(reason)) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [accountRevision])
  useEffect(() => {
    if (!account || source !== 'account') return
    let alive = true
    setLoading(true); setError('')
    projectLaunch.repositories(account, page).then(result => {
      if (alive) { setRepositories(current => page === 1 ? result.items : [...current, ...result.items]); setHasMore(result.has_more) }
    }).catch(reason => { if (alive) setError(message(reason)) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [account, page, revision, source])
  function selectAccount(value: string) { setAccountKey(value); setURL(''); setRepositories([]); setPage(1); setQuery('') }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || cloning || !url.trim() || !parent) return
    setError(''); setCloning(true)
    try {
      if (source === 'account' && account) { const result = await projectLaunch.clone(url, parent, directory.trim(), account); await onStart(result.project_path) }
      else await onClone(url.trim(), parent, directory.trim())
    } catch (reason) { setError(message(reason)) } finally { setCloning(false) }
  }
  const working = busy || cloning
  const visible = repositories.filter(item => `${item.name} ${item.description}`.toLowerCase().includes(query.toLowerCase()))
  return <form onSubmit={event => void submit(event)} className="grid min-w-0 gap-3 p-5 sm:p-6">
    <div className="grid gap-1"><strong className="text-whx-body font-semibold">Clone a repository</strong><p className="!m-0 text-whx-label text-whx-faint">Use a GitHub account from this computer, or another Git remote.</p></div>
    <WorkbenchTabs label="Repository source" value={source} onChange={value => { setSource(value); setURL(''); setError('') }} items={[{ id: 'account', label: 'My repositories', icon: 'accounts' }, { id: 'url', label: 'Repository URL', icon: 'git' }]}/>
    {source === 'account' ? <div className="grid gap-3">
      <div className="grid items-end gap-3 sm:grid-cols-2"><div className="flex min-w-0 items-end gap-2"><div className="min-w-0 flex-1"><Field label="GitHub account"><Select className="!h-10 !min-h-10" aria-label="GitHub account" value={accountKey} disabled={working || !accounts.length} onChange={event => selectAccount(event.target.value)}>{!accounts.length && <option value="">{loading ? 'Loading accounts…' : 'No connected accounts'}</option>}{accounts.map(item => <option key={key(item)} value={key(item)} disabled={item.state !== 'success'}>{item.login} · {item.host}{item.active ? ' · current' : ''}{item.state !== 'success' ? ' · sign-in required' : ''}</option>)}</Select></Field></div><IconButton icon="refresh" label="Refresh GitHub accounts" disabled={working || loading} onClick={() => { setURL(''); setRepositories([]); setPage(1); setAccountRevision(value => value + 1) }}/></div><Field label="Search repositories"><Input className="!h-10 !min-h-10" aria-label="Find a repository" placeholder="Find a repository…" value={query} onChange={event => setQuery(event.target.value)} disabled={working || !account}/></Field></div>
      {!account && !loading && <p className="!m-0 rounded-lg bg-whx-side p-4 text-whx-label leading-relaxed text-whx-faint">Sign in with GitHub CLI on this computer, then refresh your accounts. You can also clone using a repository URL.</p>}
      {account && <>
        <div className="max-h-44 overflow-y-auto rounded-lg border border-whx-border-soft" role="radiogroup" aria-label="Your repositories" aria-busy={loading}>
          {visible.map(item => <label key={item.url} className={`!flex !min-h-12 !cursor-pointer !items-center !gap-3 !border-b !border-whx-border-soft !px-3 !py-2 last:!border-0 hover:!bg-whx-hover ${url === item.url ? 'bg-whx-selection' : ''}`}><input className="!m-0 !size-3.5 !shrink-0" type="radio" name="clone-repository" value={item.url} checked={url === item.url} disabled={working} onChange={() => setURL(item.url)}/><Icon name="git" size={16}/><span className="grid min-w-0 flex-1 gap-1"><span className="truncate text-whx-label font-medium">{item.name}</span>{item.description && <small className="truncate text-whx-caption text-whx-faint">{item.description}</small>}</span><span className="text-whx-caption text-whx-faint">{item.private ? 'Private' : 'Public'}</span></label>)}
          {loading && <p role="status" className="p-4 text-whx-label text-whx-faint">Loading repositories…</p>}
          {!loading && !error && !visible.length && <p className="p-4 text-whx-label text-whx-faint">{query ? 'No matches in the loaded repositories.' : 'No repositories available to this account.'}</p>}
        </div>{hasMore && <Button className="!justify-self-start !min-h-7 !px-2 !py-1 !text-whx-caption" disabled={loading || working} onClick={() => setPage(value => value + 1)}>Load more repositories</Button>}</>}
    </div> : <Field label="Repository URL"><Input className="!h-10 !min-h-10" aria-label="Repository URL" placeholder="https://github.com/owner/project.git" value={url} onChange={event => setURL(event.target.value)} disabled={working} autoComplete="off" spellCheck={false}/></Field>}
    {error && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-whx-danger/30 bg-whx-danger/5 p-3 text-whx-label text-whx-danger"><span className="flex-1">{error}</span>{source === 'account' && account && <Button disabled={working} onClick={() => setRevision(value => value + 1)}>Retry</Button>}</div>}
    <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_180px]"><LocationField value={parent} onBrowse={onBrowse} busy={working} label="Clone into"/>
    <Field label="Folder name (optional)"><Input className="!h-10 !min-h-10" aria-label="Clone folder name" placeholder={url ? url.split('/').at(-1)?.replace(/\.git$/, '') : 'Repository name'} value={directory} onChange={event => setDirectory(event.target.value)} disabled={working}/></Field></div>
    <footer className="flex items-center justify-between gap-3 border-t border-whx-border-soft pt-4"><span className="text-whx-caption text-whx-faint">Submodules included</span><Button type="submit" tone="primary" icon="git" disabled={working || !url.trim() || !parent || (source === 'account' && !account)}>{working ? 'Cloning…' : 'Clone & open'}</Button></footer>
  </form>
}
function key(account: GitAccount) { return `${account.host}/${account.login}` }
function message(reason: unknown) { return reason instanceof Error ? reason.message : 'Could not complete this action' }
