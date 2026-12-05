import { useEffect, useState } from 'react'
import type { GitBranch } from '../../../../../types'
import { Button, Field, Input, Select } from '../../../../presentation/workbench'
import { translate as uiText } from '../../../../../lib/workspace/localization'
import type { BranchSectionProps } from './types'

type Props = BranchSectionProps & { localMergeOptions: GitBranch[]; remoteMergeOptions: GitBranch[]; onToggleSource: (name: string) => void }
const card = 'grid min-w-0 content-start gap-3 rounded-xl border border-whx-border-soft bg-whx-surface p-4'
export function BranchOperations({ current, localBranches, remoteBranches, disabled, onCreateBranch, mergeRef, onMergeRefChange, onMerge, remoteMergeTarget, remoteMergeSources, onRemoteMergeTargetChange, onRemoteMergeSourcesChange, onRemoteMerge, localMergeOptions, remoteMergeOptions, onToggleSource }: Props) {
  const [name, setName] = useState(''), [base, setBase] = useState(current || 'HEAD')
  useEffect(() => { if (current) setBase(value => value === 'HEAD' || !value ? current : value) }, [current])
  return <>
    <section className={card} aria-label="Create branch">
      <strong className="text-whx-label font-semibold">Create a local branch</strong>
      <div className="grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Field label="Name"><Input aria-label="Nome da nova branch" value={name} onChange={event => setName(event.target.value)} disabled={disabled} placeholder="feature/my-branch"/></Field>
        <Field label="Start from"><Select aria-label="Branch base da nova branch" value={base} onChange={event => setBase(event.target.value)} disabled={disabled}><option value="HEAD">HEAD</option>{localBranches.map(branch => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</Select></Field>
        <Button icon="plus" disabled={disabled || !name.trim()} onClick={() => onCreateBranch(name.trim(),base)}>{uiText('Criar branch')}</Button>
      </div>
      <small className="text-whx-caption text-whx-faint">Creates the branch without changing your current checkout.</small>
    </section>
    <div className="grid min-w-0 gap-3 lg:grid-cols-2">
      <section className={card} aria-label="Local merge">
        <strong className="text-whx-label font-semibold">Merge into {current || 'current branch'}</strong>
        <div className="flex min-w-0 flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1"><Field label="Source branch"><Select id="git-merge-ref" aria-label="Branch a fazer merge" value={mergeRef} disabled={disabled} onChange={event => onMergeRefChange(event.target.value)}><option value="">Choose a branch…</option>{localMergeOptions.map(branch => <option key={branch.name} value={branch.name}>{branch.name} · {branch.unmerged_commits || 0} commit(s)</option>)}</Select></Field></div>
          <Button icon="bridge" disabled={disabled || !mergeRef} onClick={onMerge}>Merge</Button>
        </div>
        <small className="text-whx-caption text-whx-faint">Review changes before merging into the active checkout.</small>
      </section>
      <section className={card} aria-label="Remote merge">
        <strong className="text-whx-label font-semibold">Merge remote branches</strong>
        <Field label="Target branch"><Select aria-label="Branch remota de destino" value={remoteMergeTarget} disabled={disabled} onChange={event => { onRemoteMergeTargetChange(event.target.value); onRemoteMergeSourcesChange(remoteMergeSources.filter(ref => ref !== event.target.value)) }}><option value="">Choose a target…</option>{remoteBranches.map(branch => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</Select></Field>
        <fieldset disabled={disabled || !remoteMergeTarget} className="m-0 grid min-w-0 gap-2 rounded-lg border border-whx-border-soft p-2">
          <legend className="px-1 text-whx-caption text-whx-faint">Source branches</legend>
          {!remoteMergeTarget ? <p className="m-0 text-whx-caption text-whx-faint">Choose the target first.</p> : !remoteMergeOptions.length ? <p className="m-0 text-whx-caption text-whx-faint">No branches with changes to merge.</p> : <div className="grid max-h-40 gap-1 overflow-auto">{remoteMergeOptions.map(branch => <label key={branch.name} className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-whx-label hover:bg-whx-hover"><input type="checkbox" aria-label={`Integrar ${branch.name}`} checked={remoteMergeSources.includes(branch.name)} onChange={() => onToggleSource(branch.name)}/><span className="min-w-0 flex-1 truncate" title={branch.name}>{branch.name}</span><small className="shrink-0 text-whx-caption text-whx-faint">{branch.unmerged_commits || 0}</small></label>)}</div>}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2"><small className="text-whx-caption text-whx-faint">Uses an isolated temporary worktree.</small><Button icon="network" disabled={disabled || !remoteMergeTarget || !remoteMergeSources.length} onClick={onRemoteMerge}>Merge remoto ({remoteMergeSources.length})</Button></div>
      </section>
    </div>
  </>
}
