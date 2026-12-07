import { confirmDialog } from '../../desktop'
import { request } from '../../transport/http/apiRequest'
import { formatMessage, translate } from '../../workspace/localization'

type RepositoryPublication = {
  path: string
  branch?: string
  upstream?: string
  uncommitted?: boolean
  outgoing?: number
  uncompared?: boolean
}

type PublicationCheck = { repositories: RepositoryPublication[]; incomplete?: boolean }

export async function confirmGitPublication(sessionId: string) {
  const check = await request<PublicationCheck>(
    `/api/sessions/${encodeURIComponent(sessionId)}/git/publication-check`,
    { cache: 'no-store', signal: AbortSignal.timeout(2000) },
  ).catch((): PublicationCheck => ({ repositories: [], incomplete: true }))
  const hasUncommitted = check.repositories.some((repo) => repo.uncommitted)
  if (!hasUncommitted && !check.incomplete) return true
  return confirmDialog({
    tone: 'warning',
    title: translate('Revise o Git antes de continuar'),
    message: publicationMessage(check, hasUncommitted),
    cancelLabel: translate('Voltar'),
    confirmLabel: translate('Continuar mesmo assim'),
  })
}

function publicationMessage(check: PublicationCheck, hasUncommitted: boolean) {
  const lines = check.repositories.flatMap((repo) => {
    const name = repo.path || translate('Repositório principal')
    const branch = repo.branch || 'HEAD'
    const pending = []
    if (repo.uncommitted) pending.push(translate('alterações sem commit'))
    if (repo.outgoing) {
      pending.push(repo.outgoing === 1 ? translate('1 commit por enviar') : formatMessage('{count} commits por enviar', { count: repo.outgoing }))
    }
    if (repo.uncompared) pending.push(translate('sem referência remota local para comparar'))
    return pending.length ? [`• ${name} (${branch}${repo.upstream ? ` → ${repo.upstream}` : ''}) · ${pending.join(', ')}`] : []
  })
  if (check.incomplete) lines.push(translate('Não foi possível verificar o estado Git completo.'))
  if (hasUncommitted) lines.push('', translate('Faça commit das alterações que quer preservar antes de iniciar a mudança.'))
  return lines.join('\n')
}
