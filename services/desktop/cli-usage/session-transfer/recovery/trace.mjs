const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const identity = (value) => typeof value === 'string' && uuid.test(value) ? value : 'unknown'
const engine = (value) => ['codex', 'claude'].includes(value) ? value : 'unknown'
const account = (value) => value === 'default' || (typeof value === 'string' && value.startsWith('account-') && uuid.test(value.slice(8))) ? value : 'unknown'

/** Recovery lifecycle metadata only; console capture ships bounded, redacted operational records. */
export async function traceRecovery(request, read, logger = console) {
  if (!request?.recoverOwner) return read()
  const fields = `chat=${identity(request.chatId)} session=${identity(request.sessionId)} engine=${engine(request.engine)} account=${account(request.accountId)}`
  const record = (outcome) => { try { logger.info(`[cli-recovery] ${fields} outcome=${outcome}`) } catch { /* Logging cannot affect recovery. */ } }
  record('checking')
  try {
    const result = await read()
    record(result?.terminal_id ? 'reattach' : result ? 'resume' : 'missing')
    return result
  } catch (error) { record('blocked'); throw error }
}
