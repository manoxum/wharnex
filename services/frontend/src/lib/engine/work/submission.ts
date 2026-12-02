import { readNativeSubagents, subagentMonitorAvailable } from '../subagents'
import type { WorkScope } from './types'
import { beginCliWorkRequest, bindCliWork, readCliWork, receiveCliWork } from './store'
import { ensureCliBaseline } from './baseline'
export async function prepareCliWorkSubmission(scope: WorkScope, backendSessionId: string, nativeSessionId?: string) {
  if (!readCliWork(scope).native && nativeSessionId && /^[0-9a-f-]{36}$/i.test(nativeSessionId) && subagentMonitorAvailable()) {
    try {
      const result = await readNativeSubagents({ engine: scope.engine, accountId: scope.accountId || 'default', sessionId: nativeSessionId, workOnly: true })
      bindCliWork(scope, nativeSessionId)
      if (result.work) receiveCliWork(scope, nativeSessionId, result.work)
    } catch { /* Tracking instructions and the human request remain usable without native metadata. */ }
  }
  const request = beginCliWorkRequest(scope)
  await ensureCliBaseline(scope, backendSessionId)
  return request
}
