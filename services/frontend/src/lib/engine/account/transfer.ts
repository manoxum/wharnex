import { desktopBridge } from '../../desktop/bridge/desktop'
import { request } from '../../transport/http/apiRequest'

/** Only native session history crosses profiles; credentials remain CLI-owned. */
export function transferCliAccount(sessionId: string, query: { engine: string; from: string; to: string; sessionId?: string; projectPath: string }) {
  const native = desktopBridge()?.cliUsage
  if (query.engine === 'codex' && native?.transferCodexSession) return native.transferCodexSession(query)
  return request<{ session_id: string }>(`/api/sessions/${sessionId}/cli-account-transfer`, {
    method: 'POST', body: JSON.stringify({ engine: query.engine, from: query.from, to: query.to, session_id: query.sessionId || '', human_confirmed: true }),
  })
}
