import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { GitOverview, GitAuthorSettings, GitCommitMode, GitConflictStrategy } from '../../../../types'
import { Button, IconButton, Input, Select } from '../../../presentation/workbench'

export function RepositorySettings({ overview, disabled, onChange, onConflictStrategy, onAuthorSettings, onCopyRemote }: {
  overview: GitOverview; disabled: boolean; onChange: (mode: GitCommitMode) => void
  onConflictStrategy: (strategy: GitConflictStrategy) => void
  onAuthorSettings: (settings: GitAuthorSettings) => void
  onCopyRemote: (name: string, url: string) => void
}) {
  const saved = overview.author_settings
  const [strategy, setStrategy] = useState(saved?.commit_author_strategy || 'wharnex_git_user')
  const [name, setName] = useState(saved?.custom_author_name || '')
  const [email, setEmail] = useState(saved?.custom_author_email || '')
  useEffect(() => {
    setStrategy(saved?.commit_author_strategy || 'wharnex_git_user')
    setName(saved?.custom_author_name || ''); setEmail(saved?.custom_author_email || '')
  }, [saved?.commit_author_strategy, saved?.custom_author_name, saved?.custom_author_email])
  const custom = strategy === 'custom' || strategy === 'wharnex_custom'
  return <section className="@container/git-settings grid min-w-0 content-start gap-4 p-4">
    <h3 className="!m-0 !text-whx-label !font-semibold">{uiText('Preferências Git')}</h3>
    <div className="grid divide-y divide-whx-border-soft">
      <Setting label="Modo de commit" description={overview.commit_mode === 'auto' ? 'Cada alteração aplicada e verificada fica commitada de imediato no histórico local.' : 'As alterações aplicadas ficam no worktree por commitar, com mensagem e diff preservados para revisão.'}>
        <div role="group" aria-label={uiText('Modo de commit')} className="flex flex-wrap gap-1.5">
          {(['auto', 'manual'] as const).map(mode => <Button key={mode} aria-pressed={overview.commit_mode === mode} className="!min-h-8 !px-2 !py-1 aria-pressed:!border-whx-accent aria-pressed:!bg-whx-accent-soft" disabled={disabled || overview.commit_mode_fixed} onClick={() => onChange(mode)}>{uiText(mode === 'auto' ? 'Auto-commit' : 'Sem auto-commit')}</Button>)}
        </div>
        {overview.commit_mode_fixed && <p className="!m-0 mt-2 !text-whx-caption !text-whx-faint">{uiText('A auto-evolução do Wharnex commita sempre porque rollback e ativação dependem de commits reais.')}</p>}
      </Setting>
      <Setting label="Conflitos" description="Quando o Git não consegue fazer merge sozinho">
        <Select aria-label={uiText('Estratégia de resolução de conflitos')} className="!w-full" value={overview.conflict_strategy || 'user_decide'} disabled={disabled} onChange={event => onConflictStrategy(event.target.value as GitConflictStrategy)}>
          <option value="gpt_only">{uiText('Delegar ao GPT')}</option><option value="user_only">{uiText('Resolver manualmente')}</option><option value="user_decide">{uiText('Perguntar em cada conflito')}</option>
        </Select>
      </Setting>
      <Setting label="Autoria dos commits automáticos" description="A configuração de autoria aplica-se a todos os projetos.">
        <div className="grid gap-2">
          <Select aria-label={uiText('Estratégia de autoria de commit')} className="!w-full" value={strategy} disabled={disabled} onChange={event => setStrategy(event.target.value as GitAuthorSettings['commit_author_strategy'])}>
            <option value="wharnex_git_user">{uiText('WHX + utilizador Git (padrão)')}</option><option value="wharnex">Wharnex</option><option value="git_user">{uiText('Utilizador Git autenticado')}</option><option value="custom">{uiText('Utilizador específico')}</option><option value="wharnex_custom">{uiText('WHX + utilizador específico')}</option>
          </Select>
          {custom && <div className="grid min-w-0 grid-cols-1 gap-2 @min-[800px]/git-settings:grid-cols-2"><Input aria-label={uiText('Nome do autor')} placeholder={uiText('Nome do autor')} value={name} disabled={disabled} onChange={event => setName(event.target.value)}/><Input aria-label={uiText('Email')} type="email" placeholder="autor@example.com" value={email} disabled={disabled} onChange={event => setEmail(event.target.value)}/></div>}
          <div><Button icon="check" disabled={disabled || custom && (!name.trim() || !email.trim())} onClick={() => onAuthorSettings({ commit_author_strategy: strategy, custom_author_name: name.trim() || undefined, custom_author_email: email.trim() || undefined })}>{uiText('Guardar autoria')}</Button></div>
        </div>
      </Setting>
      <Setting label="Remotos" description="Destinos de sincronização do repositório principal.">
        {!overview.remotes.length ? <p className="!m-0 !text-whx-caption !text-whx-faint">{uiText('Nenhum remoto configurado.')}</p> : <ul className="!m-0 grid list-none gap-1 !p-0">{overview.remotes.map(remote => <li key={remote.name} className="flex min-w-0 items-center gap-2"><strong className="text-whx-label font-medium">{remote.name}</strong><span className="min-w-0 flex-1 truncate font-mono text-whx-caption text-whx-faint" title={remote.url}>{remote.url}</span><IconButton className="!size-6 !min-h-6" icon="copy" label={formatMessage('Copiar URL de {name}', { name: remote.name })} onClick={() => onCopyRemote(remote.name, remote.url)}/></li>)}</ul>}
      </Setting>
    </div>
    {!overview.has_identity && <p className="!m-0 rounded-md bg-whx-warning/10 px-3 py-2 !text-whx-caption !text-whx-warning">{uiText('O repositório não tem user.name/user.email configurados. Configure a identidade antes de criar commits.')}</p>}
  </section>
}

function Setting({ label, description, children }: { label: string; description: string; children: ReactNode }) {
  return <div className="grid min-w-0 gap-3 py-4 first:pt-0 @min-[700px]/git-settings:grid-cols-[minmax(200px,0.8fr)_minmax(0,1fr)] @min-[700px]/git-settings:gap-8"><div className="grid content-start gap-1"><h4 className="!m-0 !text-whx-label !font-medium">{uiText(label)}</h4><p className="!m-0 max-w-[50ch] !text-whx-caption !leading-relaxed !text-whx-faint">{uiText(description)}</p></div><div className="min-w-0">{children}</div></div>
}
