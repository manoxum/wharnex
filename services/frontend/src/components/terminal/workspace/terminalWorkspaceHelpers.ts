import type { ConnectionStatus } from './InteractiveTerminal'

export function statusLabel(status: ConnectionStatus) {
  return ({ connecting: 'a ligar…', connected: 'ligado', closed: 'encerrado', error: 'erro' })[status]
}

/** Editor run directories are project-relative, never relative to a live shell. */
export function inDirectory(projectPath: string, cwd: string, command: string) {
  const root = projectPath.replace(/\/+$/, '')
  const directory = !cwd || cwd === '.' ? projectPath : `${root}/${cwd}`
  return `cd -- ${shellQuote(directory)} && ${command}`
}

function shellQuote(value: string) { return `'${value.replace(/'/g, `'"'"'`)}'` }
