export type DesktopCloseChoice = 'background' | 'close-window' | 'close-all'
export const closeChoices = [
  { id: 'background', label: 'Keep running in background', detail: 'Projects and agents stay active.', icon: 'minus' },
  { id: 'close-window', label: 'Close this window', detail: 'Terminal sessions stay available.', icon: 'workspace' },
  { id: 'close-all', label: 'Save session and quit', detail: 'Restore the session when reopening.', icon: 'archive' },
] as const
