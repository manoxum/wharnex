import type { GitOverview } from '../../../../types'
import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
import { gitWorktreeKindLabel } from './gitWorktreeChangeLabels'
import { GitDiffStatsButton } from '../GitDiffStatsButton'
import { gitFilePath } from '../presentation/gitFilePath'

type WorktreeFile = GitOverview['working']['files'][number]

/** One changed file. Without `selection` it is a read-only row (no commit checkbox), as in the CLI review. */
export function GitWorktreeChangeRow({ repositoryName, root, hasIdentity = false, file, disabled, selection, showOrigin, onOpenDiff, reviewing = false }: {
  reviewing?: boolean
  repositoryName: string
  root: boolean
  hasIdentity?: boolean
  file: WorktreeFile
  disabled: boolean
  selection?: { selected: boolean; onToggle: () => void }
  showOrigin: boolean
  onOpenDiff: () => void
}) {
  const selectable = canCommit(file.kind) && hasIdentity
  const diffable = file.kind !== 'submodule' && file.kind !== 'embedded_repository'
  const { name, parent } = gitFilePath(file.path)
  const showRepository = showOrigin && !root
  const selectionLabel = formatMessage(showOrigin ? 'Selecionar {path} em {repository}' : 'Selecionar {path}', showOrigin ? { path: file.path, repository: repositoryName } : { path: file.path })

  return <li className={`group !flex min-h-12 min-w-0 !items-center !gap-2 !px-2 !py-2 transition-colors ${selection?.selected || reviewing ? 'bg-whx-selection shadow-[inset_2px_0_var(--theme-tab-active)]' : 'hover:bg-whx-hover'}`}>
    {selection && <label className="!grid !size-7 !shrink-0 !self-center !place-items-center cursor-pointer" title={uiText(selectable ? 'Selecionar ficheiro para commit' : 'Este ficheiro não pode ser commitado daqui')}>
      <input className="!m-0 !block !size-4 accent-[var(--theme-accent)]" type="checkbox" checked={selection.selected} disabled={disabled || !selectable} aria-label={selectionLabel} onChange={selection.onToggle}/>
    </label>}
    <span className="grid size-6 shrink-0 self-center place-items-center text-whx-faint"><Icon name={file.kind === 'unmerged' ? 'alert' : 'file'} size={15}/></span>
    <span className="grid min-w-0 flex-1 self-center gap-0.5">
      <button type="button" className="!min-w-0 !truncate !border-0 !bg-transparent !p-0 !text-left !font-medium !text-whx-body !text-whx-text hover:!text-whx-accent focus-visible:!outline-whx-focus" title={file.path} disabled={disabled || !diffable} onClick={onOpenDiff} aria-current={reviewing ? 'true' : undefined} aria-label={formatMessage('Abrir diff de {path}', { path: file.path })}>{name}</button>
      <small className="flex min-w-0 items-center gap-1.5 text-whx-caption leading-4 text-whx-faint" title={`${repositoryName} · ${file.path}`}>
        <span className="shrink-0">{uiText(gitWorktreeKindLabel(file.kind))}</span>
        {parent && <><span aria-hidden="true">·</span><span className="truncate">{parent}</span></>}
        {showRepository && <><span aria-hidden="true">·</span><span className="max-w-32 truncate">{repositoryName}</span></>}
      </small>
    </span>
    <GitDiffStatsButton additions={file.additions || 0} deletions={file.deletions || 0} disabled={disabled || !diffable} title={uiText(diffable ? 'Ver alterações deste ficheiro' : 'Este tipo de entrada não tem diff inline')} label={formatMessage('Estatísticas de {path}', { path: file.path })} onClick={onOpenDiff}/>
  </li>
}

function canCommit(kind: WorktreeFile['kind']) {
  return kind === 'change' || kind === 'gitlink'
}
