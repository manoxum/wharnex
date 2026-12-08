import { translate as uiText, formatMessage } from "../../../../lib/workspace/localization"
import { api } from '../../../../lib/transport/http/api'
import { useEffect, useState } from 'react'
import type { GitBranch } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button } from '../../../presentation/workbench'
import { GitReleasePanel } from '../../release/GitReleasePanel'
import { BranchDirectory, BranchOperations, type BranchSectionProps } from './branches'

export function BranchSection(props: BranchSectionProps) {
  const { sessionId, repository, allowCurrentSwitch, current, detached, localBranches, remoteBranches, remotes, projectVersion, tags, disabled, remoteMergeTarget, remoteMergeSources, onRemoteMergeSourcesChange, onFetch, onPull, onSwitch, onDeleteBranch, onCopyBranch, onCopyTag, onGenerateReleaseNotes, onCreateRelease, onPush } = props
  const active = localBranches.find((branch) => branch.current)
  const upstreamRemote = active?.upstream?.split('/')[0]
  const defaultRemote = upstreamRemote || remotes[0]?.name || 'origin'
  const canSync = Boolean(current) && !detached && remotes.length > 0
  const [localMergeOptions, setLocalMergeOptions] = useState<GitBranch[]>([])
  const [remoteMergeOptions, setRemoteMergeOptions] = useState<GitBranch[]>([])
  useEffect(() => {
    let alive = true
    if (!current || detached) { setLocalMergeOptions([]); return () => { alive = false } }
    api.gitMergeCandidates(sessionId, current, repository).then((items) => { if (alive) setLocalMergeOptions(items) }).catch(() => { if (alive) setLocalMergeOptions([]) })
    return () => { alive = false }
  }, [sessionId, repository, current, detached, localBranches, remoteBranches])
  useEffect(() => {
    let alive = true
    if (!remoteMergeTarget) { setRemoteMergeOptions([]); return () => { alive = false } }
    api.gitMergeCandidates(sessionId, remoteMergeTarget, repository).then((items) => {
      if (!alive) return
      setRemoteMergeOptions(items)
      const eligible = new Set(items.map((item) => item.name))
      onRemoteMergeSourcesChange(remoteMergeSources.filter((ref) => eligible.has(ref)))
    }).catch(() => { if (alive) setRemoteMergeOptions([]) })
    return () => { alive = false }
  }, [sessionId, repository, remoteMergeTarget, localBranches, remoteBranches])
  const toggleRemoteMergeSource = (ref: string) => onRemoteMergeSourcesChange(remoteMergeSources.includes(ref) ? remoteMergeSources.filter((value) => value !== ref) : [...remoteMergeSources, ref])
  return <section data-branch-manager className="grid min-w-0 content-start gap-4 p-4 text-whx-text">
    <header className="flex min-w-0 flex-wrap items-center gap-3 border-b border-whx-border-soft pb-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-whx-accent/10 text-whx-accent"><Icon name="git" size={18}/></span>
      <div className="grid min-w-0 flex-1 gap-1"><small className="text-whx-caption text-whx-faint">{uiText("Current branch")}</small><strong className="truncate text-whx-body font-semibold" title={current}>{detached ? uiText('Detached HEAD') : current || uiText('No branch')}</strong><span className="truncate text-whx-caption text-whx-faint">{active?.upstream || uiText('No upstream configured')}</span></div>
      {canSync && active && <div className="flex flex-wrap gap-1.5 [&_button]:!min-h-7 [&_button]:!px-2 [&_button]:!py-1 [&_button]:!text-whx-caption" role="group" aria-label={uiText("Sincronização da branch atual")}>
        <Button icon="refresh" disabled={disabled} aria-label={formatMessage('Fetch de {name}', { name: defaultRemote })} onClick={() => onFetch(defaultRemote)}>{uiText("Fetch")}</Button>
        <Button icon="arrow-down" disabled={disabled} aria-label={formatMessage('Pull de {name}', { name: active.name })} onClick={() => onPull(defaultRemote,active.name)}>{uiText("Pull")}</Button>
        <Button icon="arrow-up" tone="primary" disabled={disabled} aria-label={formatMessage('Push de {name}', { name: active.name })} onClick={() => onPush(defaultRemote,active.name,!active.has_upstream)}>{uiText("Push")}{active.ahead > 0 ? ` · ${active.ahead}` : ''}</Button>
      </div>}
    </header>
    <BranchDirectory branches={[...localBranches,...remoteBranches]} disabled={disabled} allowCurrentSwitch={allowCurrentSwitch} onSwitch={onSwitch} onDelete={onDeleteBranch} onCopy={onCopyBranch}/>
    <BranchOperations {...props} localMergeOptions={localMergeOptions} remoteMergeOptions={remoteMergeOptions} onToggleSource={toggleRemoteMergeSource}/>
    <GitReleasePanel tags={tags} branches={remoteBranches} projectVersion={projectVersion} disabled={disabled} onCopyTag={onCopyTag} onGenerateReleaseNotes={onGenerateReleaseNotes} onCreateRelease={onCreateRelease}/>
  </section>
}
