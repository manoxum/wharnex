import type { Operation } from '../../../../types'
export function interactiveScopeSummary(scope?: NonNullable<import('../../../../types').ExecutionPlan['debug']>['scope']) {
  if (!scope) return 'nenhum escopo declarado'
  const groups = [
    ['paths', scope.paths], ['db', scope.connections], ['logs', scope.log_sources], ['processes', scope.processes],
    ['services', scope.services], ['containers', scope.containers], ['network', scope.network_destinations],
  ] as const
  const parts = groups.filter(([, values]) => values?.length).map(([name, values]) => `${name}=${values!.join(',')}`)
  return parts.length ? parts.join(' · ') : 'nenhum escopo declarado'
}

export function interactiveOperationLabel(op: Operation) {
  if (op.type === 'apply_patch') return 'Aplicar patch'
  if (op.type === 'command') return (op.command?.argv || []).join(' ') || 'Comando'
  if (op.type === 'shell') return `${op.shell?.shell || 'shell'} · script exato`
  if (op.type === 'sql') return `SQL · ${op.sql?.connection_id || 'conexão'} · ${op.sql?.mode || ''}`
  if (op.type === 'logs') return `Logs · ${op.logs?.source || 'fonte'}`
  if (op.type === 'filesystem') return `Filesystem · ${op.filesystem?.action || ''} ${op.filesystem?.path || ''}`
  if (op.type === 'process') return `Processo · ${op.process?.action || ''}${op.process?.pid ? ` ${op.process.pid}` : ''}`
  if (op.type === 'network') return `Rede · ${op.network?.address || ''}`
  if (op.type === 'container') return `Container · ${op.container?.action || ''} ${op.container?.name || ''}`
  return `Serviço · ${op.service?.action || ''} ${op.service?.name || ''}`
}

export function interactiveOperationDetail(op: Operation) {
  if (op.type === 'apply_patch') return patchFiles(op.patch || '')
  if (op.type === 'command') return `${op.command?.cwd || '.'} · ${op.command?.timeout_seconds || 0}s${op.command?.network ? ' · network' : ''}`
  if (op.type === 'shell') return `${op.shell?.cwd || '.'} · ${op.shell?.timeout_seconds || 0}s${op.shell?.network ? ' · network' : ''}`
  if (op.type === 'sql') return `${op.sql?.timeout_seconds || 0}s · max ${op.sql?.max_rows || 0} rows`
  if (op.type === 'logs') return `limit ${op.logs?.limit || 0}${op.logs?.filter ? ' · filtro declarado' : ''}`
  if (op.type === 'filesystem') return op.filesystem?.action === 'write' ? `${op.filesystem.content?.length || 0} bytes` : `max ${op.filesystem?.max_bytes || 0} bytes`
  if (op.type === 'process') return op.process?.signal ? `signal ${op.process.signal}` : 'lista limitada'
  if (op.type === 'network') return `TCP connect · ${op.network?.timeout_seconds || 0}s`
  if (op.type === 'container') return `${op.container?.timeout_seconds || 60}s`
  return 'systemd scoped action'
}


type ManualPatch = { path: string; content: string }

export function manualPatchEntries(planId: string, operations: Operation[]): ManualPatch[] {
  const stem = planId.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'plan'
  return operations.filter((operation) => operation.type === 'apply_patch' && Boolean(operation.patch?.trim())).map((operation, index) => ({
    path: `patches/${stem}-${String(index + 1).padStart(2, '0')}.patch`,
    content: operation.patch!.endsWith('\n') ? operation.patch! : `${operation.patch!}\n`,
  }))
}

export function shellQuote(value: string) { return `'${value.replace(/'/g, `'"'"'`)}'` }
export function manualCommand(command: { argv: string[]; cwd: string }) {
  const argv = (command.argv || []).map(shellQuote).join(' ')
  if (!argv) return ''
  return command.cwd && command.cwd !== '.' ? `(cd ${shellQuote(command.cwd)} && ${argv})` : argv
}
export function buildManualCommandBatch(patches: ManualPatch[], operations: Operation[], verification: Array<{ argv: string[]; cwd: string }>) {
  const lines = ['set -eu', '', '# Validar e aplicar os patches guardados pelo Wharnex.']
  for (const patch of patches) lines.push(`git apply --check -- ${shellQuote(patch.path)}`)
  for (const patch of patches) lines.push(`git apply -- ${shellQuote(patch.path)}`)
  const commands = operations.filter((operation) => operation.type === 'command').map((operation) => operation.command ? manualCommand(operation.command) : '').filter(Boolean)
  if (commands.length) lines.push('', '# Operações declaradas no plano.', ...commands)
  const checks = verification.map(manualCommand).filter(Boolean)
  if (checks.length) lines.push('', '# Verificações declaradas no plano.', ...checks)
  return `${lines.join('\n')}\n`
}

export function patchFiles(patch: string) { const files = [...patch.matchAll(/^\+\+\+\s+b\/(.+)$/gm)].map((m) => m[1]); return files.length ? files.join(', ') : 'unified diff' }

