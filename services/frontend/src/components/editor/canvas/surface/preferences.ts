export type EditorView = { minimap: boolean; wrap: boolean; sticky: boolean }
const key = 'wharnex.editor.view.v1'
const event = 'wharnex:editor-view-changed'
const defaults: EditorView = {minimap:false,wrap:false,sticky:true}
export function loadEditorView(): EditorView {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '{}')
    return {minimap:typeof raw.minimap === 'boolean' ? raw.minimap : defaults.minimap,wrap:typeof raw.wrap === 'boolean' ? raw.wrap : defaults.wrap,sticky:typeof raw.sticky === 'boolean' ? raw.sticky : defaults.sticky}
  } catch { return {...defaults} }
}
export function saveEditorView(value: EditorView) { localStorage.setItem(key,JSON.stringify(value)); window.dispatchEvent(new Event(event)); return value }
export function subscribeEditorView(callback: () => void) {
  const storage = (change: StorageEvent) => { if (change.key === key || change.key === null) callback() }
  window.addEventListener(event,callback);window.addEventListener('storage',storage)
  return () => {window.removeEventListener(event,callback);window.removeEventListener('storage',storage)}
}
