/** The workbench fixture supplies only the narrow Desktop capabilities it uses.
 * Individual catalogues add their own adapters; the retired Codex app-server
 * bridge is deliberately absent from the human CLI fixture contract. */
export function installFixtureBridge() {
  Object.defineProperty(window, 'wharnessDesktop', { value: {}, configurable: true })
}
