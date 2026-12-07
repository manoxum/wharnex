/** Native file-manager clipboard formats for one or more `file:` URLs, per platform. */
export function fileClipboardPayload(urls, operation, platform = process.platform) {
  const payload = { 'text/uri-list': urls.join('\r\n') + '\r\n' }
  if (platform === 'linux') {
    payload['electron application/osclipboard;format="x-special/gnome-copied-files"'] = operation + '\n' + urls.join('\n')
    payload['electron application/osclipboard;format="application/x-kde-cutselection"'] = operation === 'cut' ? '1' : '0'
  }
  if (platform === 'win32') payload['electron application/osclipboard;format="Preferred DropEffect"'] = new Blob([Uint8Array.from([operation === 'cut' ? 2 : 1, 0, 0, 0])])
  return payload
}
