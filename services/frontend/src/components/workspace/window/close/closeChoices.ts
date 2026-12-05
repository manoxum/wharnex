export type DesktopCloseChoice = 'background' | 'close-window' | 'close-all'
export const closeChoices = [
  { id: 'background', label: 'Keep running in background', detail: 'Keep projects and agents running in the tray.', icon: 'minus' },
  { id: 'close-window', label: 'Close this window', detail: 'Close the window and keep terminal sessions recoverable.', icon: 'workspace' },
  { id: 'close-all', label: 'Save session and quit', detail: 'Save the recoverable session and exit Wharnex.', icon: 'archive' },
] as const
