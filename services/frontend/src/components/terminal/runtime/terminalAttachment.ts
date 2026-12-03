import { expireTerminalWorkspaces, observeTerminalGeneration } from '../workspace/terminalWorkspaceState'
import type { TerminalSessionDescriptor } from '../../../types'

/** A successful exact-ID attachment is live proof, even if cached daemon metadata is stale. */
export async function rejectReplacedTerminal(descriptor: TerminalSessionDescriptor, requestedId: string, close: (id: string) => Promise<unknown>): Promise<boolean> {
  if (!observeTerminalGeneration(descriptor.generation || '')) return false
  expireTerminalWorkspaces()
  if (requestedId && requestedId === descriptor.terminal_id) return false
  await close(descriptor.terminal_id).catch(() => undefined)
  return true
}
