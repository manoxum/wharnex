import { useEffect, useState } from 'react'
import type { GitOverview, GitAuthorSettings, GitCommitMode, GitConflictStrategy } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'

export function RepositorySettings({ overview, disabled, onChange, onConflictStrategy, onAuthorSettings, onCopyRemote }: {
  overview: GitOverview; disabled: boolean; onChange: (mode: GitCommitMode) => void
  onConflictStrategy: (strategy: GitConflictStrategy) => void
  onAuthorSettings: (settings: GitAuthorSettings) => void
  onCopyRemote: (name: string, url: string) => void
}) {
  const authorSettings = overview.author_settings || { commit_author_strategy: 'wharnex_git_user' as const }
  const [authorStrategy, setAuthorStrategy] = useState(authorSettings.commit_author_strategy)
  const [customName, setCustomName] = useState(authorSettings.custom_author_name || '')
  const [customEmail, setCustomEmail] = useState(authorSettings.custom_author_email || '')
  useEffect(() => {
    setAuthorStrategy(authorSettings.commit_author_strategy)
    setCustomName(authorSettings.custom_author_name || '')
    setCustomEmail(authorSettings.custom_author_email || '')
  }, [authorSettings.commit_author_strategy, authorSettings.custom_author_name, authorSettings.custom_author_email])
  const needsCustom = authorStrategy === 'custom' || authorStrategy === 'wharnex_custom'
  return <div className="grid w-full gap-0 p-0 [&_input]:!h-9 [&_input]:!min-h-0 [&_select]:!h-9 [&_select]:!min-h-0">
    <CommitModeSection overview={overview} disabled={disabled} onChange={onChange}/>
    <section className="grid gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3">
      <div className="flex items-center justify-between [&>div]:grid [&>div]:gap-1 [&_span]:text-whx-caption [&_span]:text-whx-faint [&_strong]:text-whx-body [&_strong]:font-semibold"><div><span>Conflitos</span><strong>Estratégia de resolução</strong></div></div>
      <label className="grid w-full gap-2 text-whx-label text-whx-soft [&>select]:h-10 [&>select]:w-full [&>select]:rounded-md [&>select]:border [&>select]:border-whx-border [&>select]:bg-whx-surface [&>select]:px-3"><span>Quando o Git não consegue fazer merge sozinho</span><select aria-label="Estratégia de resolução de conflitos" value={overview.conflict_strategy || 'user_decide'} disabled={disabled} onChange={(event) => onConflictStrategy(event.target.value as GitConflictStrategy)}><option value="gpt_only">GPT only</option><option value="user_only">User only</option><option value="user_decide">User decide</option></select></label>
      <p className="m-0 max-w-3xl text-whx-label leading-relaxed text-whx-faint">GPT only delega automaticamente; User only bloqueia delegação ao GPT; User decide mantém a escolha caso a caso.</p>
    </section>
    <section className="grid gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3">
      <div className="flex items-center justify-between [&>div]:grid [&>div]:gap-1 [&_span]:text-whx-caption [&_span]:text-whx-faint [&_strong]:text-whx-body [&_strong]:font-semibold"><div><span>Global</span><strong>Autoria dos commits automáticos</strong></div></div>
      <label className="grid w-full gap-2 text-whx-label text-whx-soft [&>select]:h-10 [&>select]:w-full [&>select]:rounded-md [&>select]:border [&>select]:border-whx-border [&>select]:bg-whx-surface [&>select]:px-3"><span>Identidade</span><select aria-label="Estratégia de autoria de commit" value={authorStrategy} disabled={disabled} onChange={(event) => setAuthorStrategy(event.target.value as GitAuthorSettings['commit_author_strategy'])}><option value="wharnex_git_user">WHX + utilizador Git (padrão)</option><option value="wharnex">Wharnex</option><option value="git_user">Utilizador Git autenticado</option><option value="custom">Utilizador específico</option><option value="wharnex_custom">WHX + utilizador específico</option></select></label>
      {needsCustom && <div className="grid w-full gap-4 sm:grid-cols-2 [&>label]:grid [&>label]:gap-2 [&_input]:h-10 [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-whx-border [&_input]:bg-whx-surface [&_input]:px-3"><label><span>Nome</span><input value={customName} disabled={disabled} onChange={(event) => setCustomName(event.target.value)} placeholder="Nome do autor"/></label><label><span>Email</span><input type="email" value={customEmail} disabled={disabled} onChange={(event) => setCustomEmail(event.target.value)} placeholder="autor@example.com"/></label></div>}
      <div className="git-row"><button type="button" className="git-action primary" disabled={disabled || (needsCustom && (!customName.trim() || !customEmail.trim()))} onClick={() => onAuthorSettings({ commit_author_strategy: authorStrategy, custom_author_name: customName.trim() || undefined, custom_author_email: customEmail.trim() || undefined })}><Icon name="check" size={13}/> Guardar autoria</button></div>
      <p className="m-0 max-w-3xl text-whx-label leading-relaxed text-whx-faint">A configuração é global. A combinação padrão produz autores como <code>WHX - Nome &lt;email&gt;</code> quando o Git tem user.name/user.email.</p>
    </section>
    <section className="grid gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3">
      <div className="flex items-center justify-between [&>div]:grid [&>div]:gap-1 [&_span]:text-whx-caption [&_span]:text-whx-faint [&_strong]:text-whx-body [&_strong]:font-semibold"><div><span>Remotos</span><strong>Destinos configurados</strong></div><span className="git-section-count">{overview.remotes.length}</span></div>
      {overview.remotes.length === 0 ? <p className="git-empty inline">Nenhum remoto configurado.</p> : <ul className="git-remote-list">
        {overview.remotes.map((remote) => <li key={remote.name}><Icon name="network" size={13}/><strong>{remote.name}</strong><span title={remote.url}>{remote.url}</span><button type="button" className="git-inline-copy" aria-label={`Copiar URL de ${remote.name}`} title="Copiar URL do remoto" onClick={() => onCopyRemote(remote.name, remote.url)}><Icon name="copy" size={11}/></button></li>)}
      </ul>}
    </section>
  </div>
}

function CommitModeSection({ overview, disabled, onChange }: { overview: GitOverview; disabled: boolean; onChange: (mode: GitCommitMode) => void }) {
  return <section className="grid gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3">
    <div className="flex items-center justify-between [&>div]:grid [&>div]:gap-1 [&_span]:text-whx-caption [&_span]:text-whx-faint [&_strong]:text-whx-body [&_strong]:font-semibold"><div><span>Comportamento</span><strong>Modo de commit</strong></div></div>
    <div className="git-mode-switch" role="group" aria-label="Modo de commit">
      <button type="button" className={overview.commit_mode === 'auto' ? 'active' : ''} disabled={disabled || overview.commit_mode_fixed} onClick={() => onChange('auto')}><Icon name="check" size={13}/> Auto-commit</button>
      <button type="button" className={overview.commit_mode === 'manual' ? 'active' : ''} disabled={disabled || overview.commit_mode_fixed} onClick={() => onChange('manual')}><Icon name="clipboard" size={13}/> Sem auto-commit</button>
    </div>
    <p className="m-0 max-w-3xl text-whx-label leading-relaxed text-whx-faint">{overview.commit_mode === 'auto' ? 'Cada alteração aplicada e verificada fica commitada de imediato no histórico local.' : 'As alterações aplicadas ficam no worktree por commitar, com mensagem e diff preservados para revisão.'}</p>
    {overview.commit_mode_fixed && <p className="m-0 max-w-3xl text-whx-label leading-relaxed text-whx-faint">A auto-evolução do Wharnex commita sempre porque rollback e ativação dependem de commits reais.</p>}
    {!overview.has_identity && <p className="!m-0 rounded-lg border border-whx-warning/30 bg-whx-warning/10 px-3 py-2 text-whx-caption leading-relaxed text-whx-warning">O repositório não tem <code>user.name</code>/<code>user.email</code> configurados; os commits manuais vão falhar até os definir.</p>}
  </section>
}

