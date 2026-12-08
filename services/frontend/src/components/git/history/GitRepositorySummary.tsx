import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useId, useState } from 'react'
import { Icon } from '../../presentation/chrome/Icon'
import { currentBranch, repositoryLabel, type GitRepositoryOverviewEntry } from '../../../lib/git/workflow/gitProjectOverview'

export function GitRepositorySummary({ entries, compact = false }: { entries: GitRepositoryOverviewEntry[]; compact?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const listID = useId()
  const status = repositoryStatus(entries)

  return <section className={`min-w-0 ${compact ? 'text-whx-caption' : 'text-whx-label'}`} aria-label={uiText('Repositórios do projeto')}>
    <button type="button" className="!flex !min-h-9 !w-full !min-w-0 !items-center !gap-2 !rounded-none !border-0 !bg-transparent !px-4 !py-1.5 !text-left !text-whx-soft hover:!bg-whx-hover focus-visible:!outline-whx-focus" aria-label={uiText('Repositórios do projeto')} aria-expanded={expanded} aria-controls={listID} onClick={() => setExpanded((value) => !value)}>
      <span className="shrink-0 text-whx-faint"><Icon name="layers" size={15}/></span>
      <span className="min-w-0 flex-1 truncate text-whx-caption"><strong className="font-medium text-whx-soft">{uiText('Repositórios do projeto')}</strong><span className="ml-2 text-whx-faint">{entries.length}<span aria-hidden="true"> · </span><span>{status}</span></span></span>
      <span className="text-whx-faint" aria-hidden="true"><Icon name="chevron" size={11}/></span>
    </button>
    <ul id={listID} hidden={!expanded} className="!m-0 !list-none !p-0 [&>li]:flex [&>li]:min-w-0 [&>li]:items-center [&>li]:gap-2 [&>li]:border-t [&>li]:border-whx-border-soft [&>li]:px-4 [&>li]:py-2">{entries.map((entry) => {
      const branch = currentBranch(entry.overview)
      const available = entry.repository.available && Boolean(entry.overview)
      const linked = Boolean(branch?.has_upstream && !branch.gone)
      const branchName = entry.overview?.detached ? uiText('HEAD destacado') : branch?.name || entry.repository.current_branch || uiText('sem branch')
      return <li key={entry.repository.path || '__root__'} className={!available ? 'unavailable' : ''}>
        <span className="shrink-0 text-whx-faint"><Icon name={entry.repository.root ? 'git' : 'package'} size={12}/></span>
        <span className="grid min-w-0 flex-1 gap-1 [&>strong]:truncate [&>strong]:text-whx-label [&>small]:text-whx-caption [&>small]:text-whx-faint"><strong>{entry.repository.root ? uiText('Repositório principal') : repositoryLabel(entry)}</strong><small>{branchName}</small></span>
        <span className="flex shrink-0 flex-wrap items-center gap-2 font-mono text-whx-caption text-whx-faint [&>b]:inline-flex [&>b]:items-center [&>b]:gap-1 [&>b]:font-normal">
          {!available ? <b className="unavailable">{uiText('Indisponível')}</b> : linked ? <>
            <b className="linked" title={branch?.upstream}><Icon name="link" size={9}/>{branch?.upstream}</b>
            <b className="outgoing" title={uiText('Commits por enviar')}><Icon name="arrow-up" size={9}/>{branch?.ahead || 0}</b>
            <b className="incoming" title={uiText('Commits por receber')}><Icon name="arrow-down" size={9}/>{branch?.behind || 0}</b>
          </> : <b className="local">{uiText('Apenas local')}</b>}
        </span>
      </li>
    })}</ul>
    {expanded && <small className="block border-t border-whx-border-soft px-4 py-3 text-whx-caption leading-relaxed text-whx-faint">{uiText('Esta lista mostra o repositório principal e os submódulos. Os destinos de cada operação são escolhidos antes de a executar.')}</small>}
  </section>
}

function repositoryStatus(entries: GitRepositoryOverviewEntry[]) {
  let linked = 0
  let local = 0
  let unavailable = 0
  for (const entry of entries) {
    if (!entry.repository.available || !entry.overview) { unavailable += 1; continue }
    const branch = currentBranch(entry.overview)
    if (branch?.has_upstream && !branch.gone) linked += 1
    else local += 1
  }
  const parts = [
    linked ? formatMessage('{count} com remoto', { count: linked }) : '',
    local ? formatMessage('{count} apenas local', { count: local }) : '',
    unavailable ? formatMessage('{count} indisponíveis', { count: unavailable }) : '',
  ].filter(Boolean)
  return parts.join(' · ') || uiText('Sem repositórios disponíveis')
}
