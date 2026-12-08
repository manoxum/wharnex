import { WorkbenchTabs } from '../../../../presentation/tabs'
import { useEffect, useState } from 'react'
import type { GitBranch } from '../../../../../types'
import { Button, Field, Input, Select } from '../../../../presentation/workbench'
import { translate as uiText, formatMessage } from '../../../../../lib/workspace/localization'
import type { BranchSectionProps } from './types'

type Props = BranchSectionProps & { localMergeOptions: GitBranch[]; remoteMergeOptions: GitBranch[]; onToggleSource: (name: string) => void }
const card = 'grid min-w-0 content-start gap-3 py-3'
export function BranchOperations({ current, localBranches, remoteBranches, disabled, onCreateBranch, mergeRef, onMergeRefChange, onMerge, remoteMergeTarget, remoteMergeSources, onRemoteMergeTargetChange, onRemoteMergeSourcesChange, onRemoteMerge, localMergeOptions, remoteMergeOptions, onToggleSource }: Props) {
  const [view, setView] = useState('create')
  const [name, setName] = useState(''), [base, setBase] = useState(current || 'HEAD')
  useEffect(() => { if (current) setBase(value => value === 'HEAD' || !value ? current : value) }, [current])
  return <section className="min-w-0">
    <WorkbenchTabs label={uiText('Ações de branches')} value={view} onChange={setView} items={[{ id: 'create', label: uiText('Criar branch'), icon: 'plus' }, { id: 'merge', label: uiText('Merge local'), icon: 'bridge' }, { id: 'remote', label: uiText('Merge remoto'), icon: 'network' }]} className="!bg-transparent !px-0"/>
    <section hidden={view !== 'create'} className={view === 'create' ? card : 'hidden'} aria-label={uiText("Create branch")}>
      <strong className="text-whx-label font-semibold">{uiText("Create a local branch")}</strong>
      <div className="grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Field label={uiText("Name")}><Input aria-label={uiText("Nome da nova branch")} value={name} onChange={event => setName(event.target.value)} disabled={disabled} placeholder="feature/my-branch"/></Field>
        <Field label={uiText("Start from")}><Select aria-label={uiText("Branch base da nova branch")} value={base} onChange={event => setBase(event.target.value)} disabled={disabled}><option value="HEAD">HEAD</option>{localBranches.map(branch => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</Select></Field>
        <Button icon="plus" disabled={disabled || !name.trim()} onClick={() => onCreateBranch(name.trim(),base)}>{uiText('Criar branch')}</Button>
      </div>
      <small className="text-whx-caption text-whx-faint">{uiText("Creates the branch without changing your current checkout.")}</small>
    </section>
    <div className="min-w-0">
      <section hidden={view !== 'merge'} className={view === 'merge' ? card : 'hidden'} aria-label={uiText("Local merge")}>
        <strong className="text-whx-label font-semibold">{formatMessage("Merge into {branch}", { branch: current || 'HEAD' })}</strong>
        <div className="flex min-w-0 flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1"><Field label={uiText("Source branch")}><Select id="git-merge-ref" aria-label={uiText("Branch a fazer merge")} value={mergeRef} disabled={disabled} onChange={event => onMergeRefChange(event.target.value)}><option value="">{uiText("Choose a branch…")}</option>{localMergeOptions.map(branch => <option key={branch.name} value={branch.name}>{branch.name} · {branch.unmerged_commits || 0} {uiText("commit(s)")}</option>)}</Select></Field></div>
          <Button icon="bridge" disabled={disabled || !mergeRef} onClick={onMerge}>{uiText("Merge")}</Button>
        </div>
        <small className="text-whx-caption text-whx-faint">{uiText("Review changes before merging into the active checkout.")}</small>
      </section>
      <section hidden={view !== 'remote'} className={view === 'remote' ? card : 'hidden'} aria-label={uiText("Remote merge")}>
        <strong className="text-whx-label font-semibold">{uiText("Merge remote branches")}</strong>
        <Field label={uiText("Target branch")}><Select aria-label={uiText("Branch remota de destino")} value={remoteMergeTarget} disabled={disabled} onChange={event => { onRemoteMergeTargetChange(event.target.value); onRemoteMergeSourcesChange(remoteMergeSources.filter(ref => ref !== event.target.value)) }}><option value="">{uiText("Choose a target…")}</option>{remoteBranches.map(branch => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</Select></Field>
        <fieldset disabled={disabled || !remoteMergeTarget} className="m-0 grid min-w-0 gap-2 rounded-lg border border-whx-border-soft p-2">
          <legend className="px-1 text-whx-caption text-whx-faint">{uiText("Source branches")}</legend>
          {!remoteMergeTarget ? <p className="m-0 text-whx-caption text-whx-faint">{uiText("Choose the target first.")}</p> : !remoteMergeOptions.length ? <p className="m-0 text-whx-caption text-whx-faint">{uiText("No branches with changes to merge.")}</p> : <div className="grid max-h-40 gap-1 overflow-auto">{remoteMergeOptions.map(branch => <label key={branch.name} className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-whx-label hover:bg-whx-hover"><input type="checkbox" aria-label={formatMessage('Integrar {name}', { name: branch.name })} checked={remoteMergeSources.includes(branch.name)} onChange={() => onToggleSource(branch.name)}/><span className="min-w-0 flex-1 truncate" title={branch.name}>{branch.name}</span><small className="shrink-0 text-whx-caption text-whx-faint">{branch.unmerged_commits || 0}</small></label>)}</div>}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2"><small className="text-whx-caption text-whx-faint">{uiText("Uses an isolated temporary worktree.")}</small><Button icon="network" disabled={disabled || !remoteMergeTarget || !remoteMergeSources.length} onClick={onRemoteMerge}>{formatMessage("Remote merge ({count})", { count: remoteMergeSources.length })}</Button></div>
      </section>
    </div>
  </section>
}
