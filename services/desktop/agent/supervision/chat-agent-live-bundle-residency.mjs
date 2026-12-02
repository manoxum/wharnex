// Only an actual response observation retains the resident lane.
export function chatAgentLiveBundlePending(runtime) {
  return !runtime?.error && runtime?.lastResult?.status === 'waiting' && runtime?.lastTask?.type === 'AWAIT_RESPONSE'
}
