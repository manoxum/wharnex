import type { editor } from 'monaco-editor'

export function editorModelText(model: editor.ITextModel) {
  return model.getValue(undefined, true)
}

export function syncEditorModelText(instance: editor.ICodeEditor, value: string) {
  const model = instance.getModel()
  if (!model || editorModelText(model) === value.replace(/\r\n|\r|\n/g, model.getEOL())) return

  const view = instance.saveViewState()
  model.setValue(value)
  if (view) instance.restoreViewState(view)
}
