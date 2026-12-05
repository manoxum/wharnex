import { api } from '../../../../lib/transport/http/api'
import { useEffect, useState } from 'react'
import type { GitOverview, GitBranch } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { GitReleasePanel, type GitReleasePublishResult } from '../../release/GitReleasePanel'

export function BranchSection({ sessionId, repository, allowCurrentSwitch, current, detached, localBranches, remoteBranches, remotes, projectVersion, tags, disabled, mergeRef, onMergeRefChange, onMerge, remoteMergeTarget, remoteMergeSources, onRemoteMergeTargetChange, onRemoteMergeSourcesChange, onRemoteMerge, onFetch, onPull, onSwitch, onCreateBranch, onDeleteBranch, onCopyBranch, onCopyTag, onGenerateReleaseNotes, onCreateRelease, onPush }: {
  sessionId: string; repository: string; allowCurrentSwitch: boolean; current?: string; detached: boolean; localBranches: GitOverview['branches']; remoteBranches: GitOverview['branches']; remotes: GitOverview['remotes']
  projectVersion: string; tags: GitOverview['tags']
  disabled: boolean; mergeRef: string; onMergeRefChange: (value: string) => void; onMerge: () => void
  remoteMergeTarget: string; remoteMergeSources: string[]; onRemoteMergeTargetChange: (value: string) => void; onRemoteMergeSourcesChange: (values: string[]) => void; onRemoteMerge: () => void
  onFetch: (remote: string) => void; onPull: (remote: string, branch: string) => void; onSwitch: (branch: string) => void
  onCreateBranch: (branch: string, startPoint: string) => void; onDeleteBranch: (branch: string) => void; onCopyBranch: (branch: string) => void; onCopyTag: (tag: string) => void
  onGenerateReleaseNotes: (branch: string) => Promise<string>; onCreateRelease: (input: { branch: string; tag_suffix: string; title: string; body: string }) => Promise<GitReleasePublishResult>
  onPush: (remote: string, branch: string, setUpstream: boolean) => void
}) {
  const active = localBranches.find((branch) => branch.current)
  const upstreamRemote = active?.upstream?.split('/')[0]
  const defaultRemote = upstreamRemote || remotes[0]?.name || 'origin'
  const canSync = Boolean(current) && !detached && remotes.length > 0
  const [localMergeOptions, setLocalMergeOptions] = useState<GitBranch[]>([])
  const [remoteMergeOptions, setRemoteMergeOptions] = useState<GitBranch[]>([])
  const [newBranch, setNewBranch] = useState('')
  const [newBranchBase, setNewBranchBase] = useState(current || 'HEAD')
  useEffect(() => { if (current) setNewBranchBase((value) => value === 'HEAD' || !value ? current : value) }, [current])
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
  return <section className="git-branches-section grid min-w-0 content-start gap-6 p-4 [&_p]:!text-whx-label [&_small]:!text-whx-caption [&_button]:!text-whx-label [&_select]:!text-whx-label [&_input]:!text-whx-body [&_strong]:!text-whx-body [&_.git-branch-operations-heading_strong]:!text-whx-title [&_.git-branch-name]:!text-whx-body [&_.git-branch-subject]:!text-whx-caption [&_.git-branch-hero-copy>span]:!text-whx-caption [&_.git-merge-card-heading_span]:!text-whx-caption [&_.git-branch-directory-heading_strong]:!text-whx-title">
    <div className="git-branch-overview">
      <div className="git-branch-hero">
        <span className="git-branch-icon"><Icon name="git" size={16}/></span>
        <div className="git-branch-hero-copy">
          <span>Branch atual</span>
          <div className="git-branch-hero-name"><strong>{detached ? 'HEAD destacado' : current || '—'}</strong>{current && !detached && <button type="button" className="git-inline-copy" aria-label={`Copiar nome da branch ${current}`} title="Copiar nome da branch" onClick={() => onCopyBranch(current)}><Icon name="copy" size={11}/></button>}</div>
          {active && <div className="git-branch-hero-meta">
            {active.has_upstream ? <>
              {active.ahead > 0 && <span className="outgoing"><Icon name="arrow-up" size={10}/>{active.ahead} por enviar</span>}
              {active.behind > 0 && <span className="incoming"><Icon name="arrow-down" size={10}/>{active.behind} por receber</span>}
              {active.ahead === 0 && active.behind === 0 && <span className="clean"><Icon name="check" size={10}/>Em dia</span>}
              <span className="upstream"><Icon name="link" size={10}/>{active.upstream}</span>
            </> : <span className="warning"><Icon name="alert" size={10}/>Sem upstream</span>}
          </div>}
        </div>
        {canSync && active && <div className="git-branch-hero-actions" role="group" aria-label="Sincronização da branch atual">
          <button type="button" className="git-branch-icon-action" disabled={disabled} onClick={() => onFetch(defaultRemote)} aria-label={`Fetch de ${defaultRemote}`} title="Fetch"><Icon name="refresh" size={13}/></button>
          <button type="button" className="git-branch-icon-action" disabled={disabled} onClick={() => onPull(defaultRemote, active.name)} aria-label={`Pull de ${active.name}`} title="Pull"><Icon name="arrow-down" size={13}/></button>
          <button type="button" className="git-branch-icon-action primary" disabled={disabled} onClick={() => onPush(defaultRemote, active.name, !active.has_upstream)} aria-label={`Push de ${active.name}`} title="Push"><Icon name="arrow-up" size={13}/></button>
        </div>}
      </div>
      <div className="git-branch-refresh-note"><Icon name="refresh" size={11}/><span>Branch sincronizada em tempo real · referências remotas atualizadas a cada 60 s</span></div>
    </div>

    <div className="git-branch-management">
      <div className="git-branch-operations-heading">
        <div><span>Gestão</span><strong>Criar branch local</strong></div>
        <small>A nova branch é criada sem trocar o checkout atual.</small>
      </div>
      <div className="grid max-w-[1000px] items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] [&>label]:grid [&>label]:gap-2 [&>label]:text-whx-label [&_input]:h-10 [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-whx-border [&_input]:bg-whx-surface [&_input]:px-3 [&_select]:h-10 [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-whx-border [&_select]:bg-whx-surface [&_select]:px-3 [&>button]:!min-h-10">
        <label><span>Nome</span><input aria-label="Nome da nova branch" value={newBranch} disabled={disabled} onChange={(event) => setNewBranch(event.target.value)} placeholder="feature/minha-branch"/></label>
        <label><span>A partir de</span><select aria-label="Branch base da nova branch" value={newBranchBase} disabled={disabled} onChange={(event) => setNewBranchBase(event.target.value)}><option value="HEAD">HEAD atual</option>{localBranches.map((branch) => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</select></label>
        <button type="button" className="git-action primary git-branch-create-action" disabled={disabled || !newBranch.trim()} onClick={() => { const branch = newBranch.trim(); onCreateBranch(branch, newBranchBase); setNewBranch('') }}>Criar branch</button>
      </div>
      <p className="git-hint">Branches locais usam <code>git branch -d</code>; referências remotas são removidas no respetivo remoto. Nenhuma remoção usa força.</p>
    </div>

    <div className="git-branch-operations">
      <div className="git-branch-operations-heading">
        <div><span>Integração</span><strong>Operações de merge</strong></div>
        <small>Escolha o fluxo sem perder o contexto da branch atual.</small>
      </div>
      <div className="git-merge-card">
        <div className="git-merge-card-heading">
          <span className="git-merge-card-icon"><Icon name="bridge" size={14}/></span>
          <div><span>Merge local</span><strong>Integrar no branch atual</strong></div>
        </div>
        <p className="git-hint">Combina outra branch diretamente na branch que está ativa.</p>
        <div className="git-row git-merge-inline-controls">
          <label className="sr-only" htmlFor="git-merge-ref">Branch a fazer merge</label>
          <select id="git-merge-ref" value={mergeRef} disabled={disabled} onChange={(event) => onMergeRefChange(event.target.value)}>
            <option value="">Escolher branch a integrar…</option>
            {localMergeOptions.map((branch) => <option key={branch.name} value={branch.name}>{branch.name} · {branch.unmerged_commits || 0} commit(s)</option>)}
          </select>
          <button type="button" className="git-action" disabled={disabled || !mergeRef} onClick={onMerge}><Icon name="bridge" size={13}/> Merge</button>
        </div>
      </div>
      <div className="git-merge-card git-remote-merge-card">
        <div className="git-merge-card-heading">
          <span className="git-merge-card-icon"><Icon name="network" size={14}/></span>
          <div><span>Merge remoto isolado</span><strong>Integrar entre branches remotas</strong></div>
        </div>
        <div className="git-remote-merge-controls">
          <label className="git-remote-target-field"><span>Destino remoto</span><select aria-label="Branch remota de destino" value={remoteMergeTarget} disabled={disabled} onChange={(event) => { onRemoteMergeTargetChange(event.target.value); onRemoteMergeSourcesChange(remoteMergeSources.filter((ref) => ref !== event.target.value)) }}><option value="">Escolher destino…</option>{remoteBranches.map((branch) => <option key={branch.name} value={branch.name}>{branch.name}</option>)}</select></label>
          <fieldset className="git-remote-source-picker" disabled={disabled || !remoteMergeTarget}>
            <legend>Branches a integrar</legend>
            {!remoteMergeTarget && <p>Escolha primeiro a branch de destino.</p>}
            {remoteMergeTarget && remoteMergeOptions.length === 0 && <p>Não existem branches locais ou remotas com alterações por integrar.</p>}
            {remoteMergeTarget && remoteMergeOptions.length > 0 && <div className="git-remote-source-list">{remoteMergeOptions.map((branch) => {
              const selected = remoteMergeSources.includes(branch.name)
              return <label key={branch.name} className={`git-remote-source-option ${selected ? 'selected' : ''}`}>
                <input type="checkbox" checked={selected} onChange={() => toggleRemoteMergeSource(branch.name)} aria-label={`Integrar ${branch.name}`}/>
                <span className="git-remote-source-check"><Icon name={selected ? 'check' : 'git'} size={11}/></span>
                <span title={branch.name}>{branch.name} <small>{branch.remote ? `· remoto · ${branch.unmerged_commits || 0}` : `· local · ${branch.unmerged_commits || 0}`}</small></span>
              </label>
            })}</div>}
          </fieldset>
          <div className="git-remote-merge-footer">
            <p className="git-hint">Usa um worktree temporário; a branch local atual não é alternada.</p>
            <button type="button" className="git-action primary" disabled={disabled || !remoteMergeTarget || remoteMergeSources.length === 0} onClick={onRemoteMerge}><Icon name="network" size={13}/> Merge remoto ({remoteMergeSources.length})</button>
          </div>
        </div>
      </div>
    </div>

    <div className="git-branch-directory">
      <div className="git-branch-directory-heading">
        <div><span>Repositório</span><strong>Branches disponíveis</strong></div>
        <span>{localBranches.length + remoteBranches.length} no total</span>
      </div>
      <BranchList title="Locais" description="Branches disponíveis no workspace" branches={localBranches} disabled={disabled} allowCurrentSwitch={allowCurrentSwitch} onSwitch={onSwitch} onDelete={onDeleteBranch} onCopy={onCopyBranch}/>
      <BranchList title="Remotas" description="Referências conhecidas no servidor" branches={remoteBranches} disabled={disabled} allowCurrentSwitch={allowCurrentSwitch} onSwitch={onSwitch} onDelete={onDeleteBranch} onCopy={onCopyBranch}/>
    </div>

    <GitReleasePanel
      tags={tags} branches={remoteBranches} projectVersion={projectVersion} disabled={disabled}
      onCopyTag={onCopyTag} onGenerateReleaseNotes={onGenerateReleaseNotes} onCreateRelease={onCreateRelease}
    />

  </section>
}

function BranchList({ title, description, branches, disabled = false, allowCurrentSwitch = false, onSwitch, onDelete, onCopy }: { title: string; description: string; branches: GitBranch[]; disabled?: boolean; allowCurrentSwitch?: boolean; onSwitch?: (branch: string) => void; onDelete?: (branch: string) => void; onCopy: (branch: string) => void }) {
  return <div className="git-branch-group">
    <div className="git-branch-group-heading">
      <div className="git-branch-group-title"><span className="git-branch-group-icon"><Icon name="git" size={12}/></span><div><strong>{title}</strong><small>{description}</small></div></div>
      <span className="git-section-count">{branches.length}</span>
    </div>
    <ul className="git-branch-list">{branches.map((branch) => {
      const counterpartLabel = branch.remote ? (branch.has_counterpart ? `Existe localmente como ${branch.counterpart}` : 'Ainda não existe localmente') : (branch.has_counterpart ? `Existe remotamente como ${branch.counterpart}` : 'Ainda não existe remotamente')
      const counterpartText = branch.remote ? (branch.has_counterpart ? 'Local' : 'Sem local') : (branch.has_counterpart ? 'Remota' : 'Sem remota')
      const inSync = branch.ahead === 0 && branch.behind === 0
      const createsLocal = Boolean(branch.remote) && !branch.has_counterpart
      const switchLabel = createsLocal ? `Criar branch local a partir de ${branch.name}` : `Alternar para ${branch.name}`
      return <li key={branch.name} className={`${branch.current ? 'current' : ''} ${branch.remote ? 'remote' : ''}`}>
        <div className="git-branch-primary">
          <span className="git-branch-marker"><Icon name="git" size={12}/></span>
          <span className="git-branch-copy">
            <span className="git-branch-name" title={branch.name}>{branch.name}</span>
            {branch.subject && <span className="git-branch-subject" title={branch.subject}>{branch.subject}</span>}
          </span>
        </div>
        <div className="git-branch-row-meta">
          {branch.current && <span className="git-branch-current-badge">Atual</span>}
          <span className="git-branch-sync" aria-label={`Sincronização de ${branch.name}`}>
            {inSync && <span className="git-branch-state clean" title="Sem commits pendentes de sincronização"><Icon name="check" size={10}/><b>Em dia</b></span>}
            {branch.ahead > 0 && <span className="active outgoing" title={`${branch.ahead} commit(s) para enviar`}><Icon name="arrow-up" size={11}/><b>{branch.ahead}</b></span>}
            {branch.behind > 0 && <span className="active incoming" title={`${branch.behind} commit(s) para receber`}><Icon name="arrow-down" size={11}/><b>{branch.behind}</b></span>}
            <span className={`git-branch-counterpart ${branch.has_counterpart ? 'active' : ''}`} title={counterpartLabel} aria-label={counterpartLabel}><Icon name="link" size={10}/><b>{counterpartText}</b></span>
          </span>
          <button type="button" className="git-inline-copy git-branch-copy-action" aria-label={`Copiar nome da branch ${branch.name}`} title="Copiar nome da branch" onClick={() => onCopy(branch.name)}><Icon name="copy" size={11}/></button>
          {onSwitch && (!branch.current || allowCurrentSwitch) && <button type="button" className="git-action small git-branch-row-action git-branch-switch" disabled={disabled} onClick={() => onSwitch(branch.name)} aria-label={switchLabel} title={switchLabel}><Icon name={createsLocal ? 'plus' : 'arrow-right'} size={12}/></button>}
          {onDelete && !branch.current && <button type="button" className="git-action small danger git-branch-row-action git-branch-delete" disabled={disabled} onClick={() => onDelete(branch.name)} aria-label={`Remover branch ${branch.name}`} title={`Remover branch ${branch.name}`}><Icon name="trash" size={12}/></button>}
        </div>
      </li>
    })}</ul>
  </div>
}

