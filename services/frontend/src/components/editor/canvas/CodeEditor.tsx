import { useEffect, useLayoutEffect, useRef } from 'react'
import { focusEditorWhenAvailable } from './focus'
import { editorSurfaceOptions, loadEditorView, saveEditorView, subscribeEditorView, persistEditorViewState, loadEditorViewState, gitChangeAtLine, gitChangeDecorations, runtimeMarkerDecorations, runActionDecorations } from './surface'
import type * as Monaco from 'monaco-editor'
import { activeMonacoTheme, configureMonaco, editorModelURI, monaco, useMonacoRuntime } from '../../../lib/editor/runtime/monaco'
import { editorLanguageForPath } from '../../../lib/editor/runtime/editorLanguage'
import type { EditorGitChange } from '../../../lib/editor/runtime/editorGitChanges'
import type { EditorRuntimeMarker } from '../../../lib/editor/runtime/editorRuntimeMarkers'
import { subscribeUIPreferences, workspaceEditorFontSize } from '../../../lib/workspace/preferences/uiPreferences'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'
type Cursor = { line: number; column: number }
type RunAction = { id: string; label: string; line?: number }

type Props = {
  path: string
  viewStateScope?: string
  value: string
  onChange: (value: string) => void
  onSave: () => void
  onCursorChange: (cursor: Cursor) => void
  onRunSelection?: (text: string) => void
  runActions?: RunAction[]
  onRunAction?: (id: string) => void
  gitChanges?: EditorGitChange[]
  onGitChangeClick?: (change: EditorGitChange) => void
  runtimeMarkers?: EditorRuntimeMarker[]
  readOnly?: boolean
  revealLine?: number
  revealColumn?: number
  revealNonce?: number
}

// The surface below dereferences `monaco` from most of its effects, so it is
// only mounted once the runtime is actually loaded. A file preview or the
// conflict resolver can open without the editor workspace ever having been
// activated, and startup no longer loads Monaco for everyone.
export function CodeEditor(props: Props) {
  const runtimeReady = useMonacoRuntime()
  if (!runtimeReady) return <div className="code-editor-loading"><ContentSkeleton label="A carregar editor" rows={8}/></div>
  return <CodeEditorSurface {...props}/>
}

function CodeEditorSurface({ path, viewStateScope = '', value, onChange, onSave, onCursorChange, onRunSelection, runActions = [], onRunAction, gitChanges = [], onGitChangeClick, runtimeMarkers = [], readOnly = false, revealLine, revealColumn, revealNonce = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
  const activePath = useRef(path)
  const viewStates = useRef(new Map<string, Monaco.editor.ICodeEditorViewState | null>())
  const onChangeRef = useRef(onChange)
  const onSaveRef = useRef(onSave)
  const onCursorRef = useRef(onCursorChange)
  const onRunSelectionRef = useRef(onRunSelection)
  const onRunActionRef = useRef(onRunAction)
  const onGitChangeClickRef = useRef(onGitChangeClick)
  const runActionsRef = useRef(runActions)
  const gitChangesRef = useRef(gitChanges)
  const runtimeMarkersRef = useRef(runtimeMarkers)
  const embeddedDecorations = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null)
  const runDecorations = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null)
  const gitDecorations = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null)
  const runtimeDecorations = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null)

  onChangeRef.current = onChange
  onSaveRef.current = onSave
  onCursorRef.current = onCursorChange
  onRunSelectionRef.current = onRunSelection
  onRunActionRef.current = onRunAction
  onGitChangeClickRef.current = onGitChangeClick
  runActionsRef.current = runActions
  gitChangesRef.current = gitChanges
  runtimeMarkersRef.current = runtimeMarkers

  useLayoutEffect(() => {
    if (!host.current) return
    configureMonaco()
    const instance = monaco.editor.create(host.current, editorSurfaceOptions(readOnly))
    editor.current = instance
    const refreshEmbeddedDecorations = () => {
      const model = instance.getModel()
      if (!model) return
      const decorations: Monaco.editor.IModelDeltaDecoration[] = []
      const expression = /\b(html|sql|css|graphql)\s*`([\s\S]*?)`/gi
      let match: RegExpExecArray | null
      const text = model.getValue()
      while ((match = expression.exec(text))) {
        const bodyOffset = match.index + match[0].indexOf('`') + 1
        const bodyEnd = bodyOffset + match[2].length
        const start = model.getPositionAt(bodyOffset)
        const end = model.getPositionAt(bodyEnd)
        decorations.push({
          range: new monaco.Range(start.lineNumber, start.column, end.lineNumber, end.column),
          options: { inlineClassName: `embedded-code-scope embedded-code-${match[1].toLowerCase()}`, hoverMessage: { value: `${match[1].toUpperCase()} incorporado` } },
        })
      }
      embeddedDecorations.current?.clear()
      embeddedDecorations.current = instance.createDecorationsCollection(decorations)
    }
    const refreshRunDecorations = () => {
      const model = instance.getModel()
      if (!model) return
      runDecorations.current?.clear()
      runDecorations.current = instance.createDecorationsCollection(runActionDecorations(runActionsRef.current, model.getLineCount()))
    }
    const contentSubscription = instance.onDidChangeModelContent(() => {
      onChangeRef.current(instance.getValue())
      refreshEmbeddedDecorations()
      refreshRunDecorations()
    })
    const cursorSubscription = instance.onDidChangeCursorPosition(({ position }) => {
      onCursorRef.current({ line: position.lineNumber, column: position.column })
    })
    const mouseSubscription = instance.onMouseDown((event) => {
      const line = event.target.position?.lineNumber ?? event.target.range?.startLineNumber
      if (event.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS && line) {
        const change = gitChangeAtLine(gitChangesRef.current, line, instance.getModel()?.getLineCount() || line)
        if (change) { onGitChangeClickRef.current?.(change); return }
      }
      if (event.target.type !== monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN) return
      const action = line ? runActionsRef.current.find((item) => item.line === line) : undefined
      if (action) onRunActionRef.current?.(action.id)
    })
    instance.addAction({
      id: 'wharnex.save',
      label: 'Wharnex: Guardar ficheiro',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => onSaveRef.current(),
    })
    instance.addAction({
      id: 'wharnex.run-selection',
      label: 'Wharnex: Executar no terminal',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter],
      contextMenuGroupId: 'wharnex.execution',
      contextMenuOrder: 1,
      run: () => {
        const model = instance.getModel()
        const selection = instance.getSelection()
        if (!model || !selection) return
        if (!selection.isEmpty()) {
          const text = model.getValueInRange(selection).trim()
          if (text) onRunSelectionRef.current?.(text)
          return
        }
        const line = instance.getPosition()?.lineNumber
        const lineAction = line ? runActionsRef.current.find((item) => item.line === line) : undefined
        if (lineAction) { onRunActionRef.current?.(lineAction.id); return }
        const globalAction = runActionsRef.current.find((item) => item.line === undefined)
        if (globalAction) { onRunActionRef.current?.(globalAction.id); return }
        if (line) {
          const text = model.getLineContent(line).trim()
          if (text) onRunSelectionRef.current?.(text)
        }
      },
    })
    instance.addAction({
      id: 'wharnex.toggle-word-wrap',
      label: 'Wharnex: Toggle word wrap',
      keybindings: [monaco.KeyMod.Alt | monaco.KeyCode.KeyZ],
      run: () => { const view = loadEditorView(); saveEditorView({...view,wrap:!view.wrap}) },
    })
    return () => {
      const finalPath = activePath.current
      if (finalPath) persistEditorViewState(viewStateScope, finalPath, instance.saveViewState())
      contentSubscription.dispose()
      cursorSubscription.dispose()
      mouseSubscription.dispose()
      embeddedDecorations.current?.clear()
      embeddedDecorations.current = null
      runDecorations.current?.clear()
      runDecorations.current = null
      gitDecorations.current?.clear()
      gitDecorations.current = null
      runtimeDecorations.current?.clear()
      runtimeDecorations.current = null
      instance.dispose()
      editor.current = null
    }
  }, [])

  useEffect(() => subscribeEditorView(() => { const view = loadEditorView(); editor.current?.updateOptions({wordWrap:view.wrap ? 'on' : 'off',minimap:{enabled:view.minimap},stickyScroll:{enabled:view.sticky,maxLineCount:3}}) }), [])

  useEffect(() => subscribeUIPreferences((preferences) => {
    monaco.editor.setTheme(activeMonacoTheme())
    editor.current?.updateOptions({ fontSize: workspaceEditorFontSize(preferences), lineHeight: Math.round(workspaceEditorFontSize(preferences) * 1.65) })
  }), [])

  useEffect(() => {
    const instance = editor.current
    if (!instance) return
    const previous = activePath.current
    if (previous) {
      const state = instance.saveViewState()
      viewStates.current.set(previous, state)
      persistEditorViewState(viewStateScope, previous, state)
    }
    const uri = editorModelURI(path, viewStateScope)
    const language = editorLanguageForPath(path)
    let model = monaco.editor.getModel(uri)
    if (!model) model = monaco.editor.createModel(value, language, uri)
    else {
      monaco.editor.setModelLanguage(model, language)
      if (model.getValue() !== value) model.setValue(value)
    }
    activePath.current = path
    instance.setModel(model)
    const text = model.getValue()
    const decorations: Monaco.editor.IModelDeltaDecoration[] = []
    const expression = /\b(html|sql|css|graphql)\s*`([\s\S]*?)`/gi
    let match: RegExpExecArray | null
    while ((match = expression.exec(text))) {
      const bodyOffset = match.index + match[0].indexOf('`') + 1
      const bodyEnd = bodyOffset + match[2].length
      const start = model.getPositionAt(bodyOffset)
      const end = model.getPositionAt(bodyEnd)
      decorations.push({ range: new monaco.Range(start.lineNumber, start.column, end.lineNumber, end.column), options: { inlineClassName: `embedded-code-scope embedded-code-${match[1].toLowerCase()}` } })
    }
    embeddedDecorations.current?.clear()
    embeddedDecorations.current = instance.createDecorationsCollection(decorations)
    runDecorations.current?.clear()
    runDecorations.current = instance.createDecorationsCollection(runActionDecorations(runActionsRef.current, model.getLineCount()))
    gitDecorations.current?.clear()
    gitDecorations.current = instance.createDecorationsCollection(gitChangeDecorations(gitChangesRef.current, model.getLineCount()))
    runtimeDecorations.current?.clear()
    runtimeDecorations.current = instance.createDecorationsCollection(runtimeMarkerDecorations(runtimeMarkersRef.current, model.getLineCount()))
    const state = viewStates.current.get(path) ?? loadEditorViewState(viewStateScope, path)
    if (state) { viewStates.current.set(path, state); instance.restoreViewState(state) }
    focusEditorWhenAvailable(instance, host.current)
  }, [path, viewStateScope])

  useEffect(() => {
    const instance = editor.current
    const model = instance?.getModel()
    if (!instance || !model || !revealLine || !revealNonce || activePath.current !== path) return
    const lineNumber = Math.min(Math.max(1, revealLine), model.getLineCount())
    const column = Math.min(Math.max(1, revealColumn || 1), model.getLineMaxColumn(lineNumber))
    const position = { lineNumber, column }
    instance.setPosition(position)
    instance.revealPositionInCenter(position)
    focusEditorWhenAvailable(instance, host.current)
  }, [path, revealColumn, revealLine, revealNonce])

  useEffect(() => {
    const instance = editor.current
    if (!instance || activePath.current !== path) return
    const model = instance.getModel()
    if (model && model.getValue() !== value) model.setValue(value)
  }, [path, value])

  useEffect(() => {
    const instance = editor.current
    const model = instance?.getModel()
    if (!instance || !model || activePath.current !== path) return
    runDecorations.current?.clear()
    runDecorations.current = instance.createDecorationsCollection(runActionDecorations(runActions, model.getLineCount()))
  }, [path, runActions])

  useEffect(() => {
    const instance = editor.current
    const model = instance?.getModel()
    if (!instance || !model || activePath.current !== path) return
    gitDecorations.current?.clear()
    gitDecorations.current = instance.createDecorationsCollection(gitChangeDecorations(gitChanges, model.getLineCount()))
  }, [gitChanges, path])

  useEffect(() => {
    const instance = editor.current
    const model = instance?.getModel()
    if (!instance || !model || activePath.current !== path) return
    runtimeDecorations.current?.clear()
    runtimeDecorations.current = instance.createDecorationsCollection(runtimeMarkerDecorations(runtimeMarkers, model.getLineCount()))
  }, [path, runtimeMarkers])

  return <div className="monaco-editor-host !relative !min-h-0 !min-w-0 !flex-1 !overflow-hidden !border-0 !shadow-none" ref={host} aria-label={`Editor de ${path}`} />
}
