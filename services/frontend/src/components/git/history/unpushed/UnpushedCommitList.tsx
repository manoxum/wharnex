import type { GitUnpushedOverview } from '../../../../types'
import { formatMessage, interfaceLocale } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'

type Props = {
  commits: GitUnpushedOverview['commits']; selected: Set<string>; blocked: boolean
  canSelect: boolean; fill: boolean; onToggle: (sha: string, checked: boolean) => void; onOpen: (sha: string) => void
}

export function UnpushedCommitList({ commits, selected, blocked, canSelect, fill, onToggle, onOpen }: Props) {
  const date = (value: string) => {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(interfaceLocale() === 'pt' ? 'pt-PT' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(parsed)
  }
  return <ul data-unpushed-commits className={`!m-0 grid auto-rows-max content-start !list-none !gap-0 !p-0 ${fill ? '!min-h-0 !min-w-0 !flex-1 !overflow-y-auto' : ''}`}>
    {commits.map(commit => <li key={commit.sha} className="grid min-h-[42px] grid-cols-[14px_16px_minmax(0,1fr)_auto] items-center gap-2 border-b border-whx-border-soft px-3 py-2 last:border-b-0 hover:bg-whx-hover">
      <input type="checkbox" className="!m-0 !size-3.5 !min-h-0 accent-whx-accent" aria-label={formatMessage('Selecionar {subject}', { subject: commit.subject })} checked={selected.has(commit.sha)} disabled={blocked || !canSelect} onChange={event => onToggle(commit.sha, event.target.checked)}/>
      <span className="text-whx-faint"><Icon name="git" size={13}/></span>
      <button type="button" className="!grid !min-h-0 !min-w-0 !gap-0.5 !border-0 !bg-transparent !p-0 !text-left !shadow-none focus-visible:!outline-whx-focus" disabled={blocked} onClick={() => onOpen(commit.sha)}>
        <strong className="truncate text-whx-label font-medium text-whx-text" title={commit.subject}>{commit.subject}</strong>
        <span className="truncate text-whx-caption text-whx-faint"><code>{commit.short_sha}</code> · {commit.author_name} · <time dateTime={commit.committed_at}>{date(commit.committed_at)}</time></span>
      </button>
      <button type="button" className="!flex !min-h-6 !items-center !gap-1.5 !rounded !border-0 !bg-transparent !px-1 !py-0 !font-mono !text-whx-caption !shadow-none focus-visible:!outline-whx-focus" aria-label={formatMessage('Abrir diff do commit {sha}', { sha: commit.short_sha })} disabled={blocked} onClick={() => onOpen(commit.sha)}><span className="text-whx-success">+{commit.additions || 0}</span><span className="text-whx-danger">−{commit.deletions || 0}</span></button>
    </li>)}
  </ul>
}
