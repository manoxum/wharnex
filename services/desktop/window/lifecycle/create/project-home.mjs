/** A project chooser has fixed geometry, independently of saved workspace placement. */
export function projectHomeWindowOptions({ recovery, surface, browserMonitor }) {
  if (surface || browserMonitor || recovery?.projects?.length) return undefined
  return { width: 720, height: 520, minWidth: 720, minHeight: 520, maxWidth: 720, maxHeight: 520, resizable: false, maximizable: false, fullscreenable: false }
}
