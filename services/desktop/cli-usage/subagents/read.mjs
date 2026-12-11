import os from 'node:os'
import { cliHome } from '../homes.mjs'
import { UUID, noLinks } from '../session-transfer/index.mjs'
import { codexAgents } from './codex.mjs'
import { claudeAgents } from './claude.mjs'

/** Native session ownership is mandatory; no newest-project or account-wide transcript fallback. */
export async function readSubagents(request, { home = os.homedir(), env = process.env } = {}) {
  const { engine, accountId, sessionId, agentId, workOnly, taskRegistry } = request || {}
  if (!UUID.test(sessionId || '') || (agentId !== undefined && (typeof agentId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(agentId)))) throw new Error('Identidade de sessão ou subagente inválida.')
  if (workOnly !== undefined && typeof workOnly !== 'boolean') throw new Error('Vista nativa inválida.')
  const profile = cliHome(engine, accountId, { home, env })
  await noLinks(profile, true)
  const result = engine === 'codex'
    ? await codexAgents(profile, sessionId, accountId === 'default' && env.CODEX_SQLITE_HOME ? env.CODEX_SQLITE_HOME : profile, workOnly, taskRegistry, home)
    : await claudeAgents(profile, sessionId, workOnly, taskRegistry, home)
  const selected = agentId === undefined ? undefined : result.agents.find((agent) => agent.id === agentId)
  if (agentId !== undefined && !selected) throw new Error('Este subagente não pertence à sessão selecionada.')
  return { agents: result.agents.map(({ messages: _messages, truncated, ...agent }) => ({ ...agent, truncated })),
    ...(selected ? { transcript: { agentId, messages: selected.messages, truncated: selected.truncated } } : {}),
    ...(result.work ? { work: result.work } : {}), truncated: result.truncated, observedAt: Date.now() }
}
