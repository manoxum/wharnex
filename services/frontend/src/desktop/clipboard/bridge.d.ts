type DesktopWorkspaceFiles = { projectPath: string; paths: string[] }
interface DesktopClipboardBridge {
  copyContextZip(request: { sessionId: string }): Promise<ContextClipboardResult>
  readText(): Promise<string>
  writeText(text: string): Promise<{ ok: boolean }>
  /** PNG or JPEG bytes placed on the clipboard as an image (human copy action of the attachment preview). */
  writeImage?(request: { mime: string; bytes: Uint8Array }): Promise<{ ok: boolean }>
  /** A private temporary copy of the bytes, placed on the clipboard as a file reference. */
  writeAttachmentFile?(request: { name: string; bytes: Uint8Array }): Promise<{ ok: boolean; name: string }>
  copyFiles?(request: DesktopWorkspaceFiles & { operation: 'copy' | 'cut' }): Promise<{ ok: boolean; count: number }>
  revealFile?(request: DesktopWorkspaceFiles): Promise<{ ok: boolean }>
}
