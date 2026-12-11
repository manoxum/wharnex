import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'
import type { ReviewRepository } from '../../../../lib/engine/work/review'
import { GitWorktreeChangeRow } from '../../../git/review'
import { Button } from '../../../presentation/workbench'

export function RepositoryChanges({ repositories, onFile, onCommit, loadingFile }: { repositories: ReviewRepository[]; onFile: (repository: ReviewRepository, path: string) => void; onCommit: (repository: ReviewRepository) => void; loadingFile: string }) {
  return <div className="grid min-w-0 content-start gap-3 p-3">
    {repositories.map(repository => <section key={repository.path} className="min-w-0 overflow-hidden rounded-xl border border-whx-border-soft bg-whx-surface">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-whx-border-soft px-3 py-2"><strong className="min-w-0 truncate text-whx-label">{repository.path ? repository.label : uiText('Main repository')}</strong><span className="text-whx-caption text-whx-faint">{formatMessage('{count} pending files', { count: repository.files.length })}</span></header>
      {repository.error && <p className="m-0 px-3 py-2 text-whx-caption text-whx-warning">{repository.error}</p>}
      {!!repository.beforeDirty.length && <p className="m-0 px-3 py-2 text-whx-caption text-whx-warning">{formatMessage('{count} files already had changes before this run. They are not automatically attributed to the CLI.', { count: repository.beforeDirty.length })}</p>}
      {repository.committed && <div className="px-3 py-2"><Button icon="git" onClick={() => onCommit(repository)}>{uiText('Compare commits')} · {repository.committed.from.slice(0,8)} → {repository.committed.to.slice(0,8)}</Button></div>}
      {!repository.files.length && <p className="m-0 p-3 text-whx-label text-whx-faint">{uiText('No pending worktree changes.')}</p>}
      {!!repository.files.length && <ul className="m-0 grid min-w-0 list-none divide-y divide-whx-border-soft p-0">
        {repository.files.map(item => <GitWorktreeChangeRow key={`${item.kind}:${item.path}`} repositoryName={repository.path ? repository.label : uiText('Main repository')} root={!repository.path} file={item} disabled={Boolean(loadingFile)} showOrigin={false} onOpenDiff={() => onFile(repository,item.path)}/>)}
      </ul>}
    </section>)}
    {!repositories.length && <p className="m-0 p-6 text-center text-whx-label text-whx-faint">{uiText('No repositories to review.')}</p>}
  </div>
}
