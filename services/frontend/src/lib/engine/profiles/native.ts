const unavailable = new WeakSet<object>()

/** A renderer may reload its preload before the already-running main process restarts. */
export async function withProfileHandler<T>(channel: 'profiles' | 'save-label' | 'set-default', operation: object | undefined,
  invoke: () => Promise<T>, local: () => T | Promise<T>): Promise<T> {
  if (!operation || unavailable.has(operation)) return local()
  try { return await invoke() }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!message.includes(`No handler registered for 'wharnex:cli-accounts:${channel}'`)) throw error
    unavailable.add(operation)
    return local()
  }
}
