type DesktopWorkspaceFiles = { projectPath: string; paths: string[] }
interface DesktopClipboardBridge {
  copyContextZip(request: { sessionId: string }): Promise<ContextClipboardResult>
  readText(): Promise<string>
  writeText(text: string): Promise<{ ok: boolean }>
  copyFiles?(request: DesktopWorkspaceFiles & { operation: 'copy' | 'cut' }): Promise<{ ok: boolean; count: number }>
  revealFile?(request: DesktopWorkspaceFiles): Promise<{ ok: boolean }>
}
