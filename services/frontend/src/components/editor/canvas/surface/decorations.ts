import type * as Monaco from 'monaco-editor'
import { monaco } from '../../../../lib/editor/runtime/monaco'
import type { EditorGitChange } from '../../../../lib/editor/runtime/editorGitChanges'
import type { EditorRuntimeMarker } from '../../../../lib/editor/runtime/editorRuntimeMarkers'
type RunAction = {id:string;label:string;line?:number}
export function gitChangeAtLine(changes: EditorGitChange[], line: number, lineCount: number) {
  return changes.find((change) => change.kind === 'deleted' ? Math.min(change.anchorLine, lineCount) === line : line >= change.startLine && line <= change.endLine)
}

export function gitChangeDecorations(changes: EditorGitChange[], lineCount: number): Monaco.editor.IModelDeltaDecoration[] {
  return changes.flatMap((change) => {
    if (lineCount < 1) return []
    const startLine = Math.min(Math.max(1, change.startLine), lineCount)
    const endLine = Math.min(Math.max(startLine, change.endLine), lineCount)
    const label = change.kind === 'added' ? 'Linhas adicionadas' : change.kind === 'deleted' ? 'Linhas removidas' : 'Linhas modificadas'
    return [{
      range: new monaco.Range(startLine, 1, endLine, 1),
      options: {
        isWholeLine: true,
        linesDecorationsClassName: `editor-git-change-marker editor-git-change-marker-${change.kind}`,
        hoverMessage: { value: `${label} · clique no marcador para abrir este diff` },
      },
    }]
  })
}

export function runtimeMarkerDecorations(markers: EditorRuntimeMarker[], lineCount: number): Monaco.editor.IModelDeltaDecoration[] {
  return markers.flatMap((marker) => {
    if (marker.line < 1 || marker.line > lineCount) return []
    return [{
      range: new monaco.Range(marker.line, 1, marker.line, 1),
      options: {
        isWholeLine: false,
        glyphMarginClassName: `editor-compose-glyph state-${marker.tone}`,
        glyphMarginHoverMessage: { value: marker.label },
      },
    }]
  })
}

export function runActionDecorations(runActions: RunAction[], lineCount: number): Monaco.editor.IModelDeltaDecoration[] {
  return runActions.flatMap((action) => {
    if (!action.line || action.line < 1 || action.line > lineCount) return []
    return [{
      range: new monaco.Range(action.line, 1, action.line, 1),
      options: {
        isWholeLine: false,
        glyphMarginClassName: 'editor-run-glyph',
        glyphMarginHoverMessage: { value: `Executar: ${action.label}` },
      },
    }]
  })
}

export function embeddedCodeDecorations(model: Monaco.editor.ITextModel): Monaco.editor.IModelDeltaDecoration[] {
  const decorations: Monaco.editor.IModelDeltaDecoration[] = []
  const expression = /\b(html|sql|css|graphql)\s*`([\s\S]*?)`/gi
  for (const match of model.getValue().matchAll(expression)) {
    const offset = match.index + match[0].indexOf('`') + 1
    const start = model.getPositionAt(offset)
    const end = model.getPositionAt(offset + match[2].length)
    decorations.push({
      range: new monaco.Range(start.lineNumber, start.column, end.lineNumber, end.column),
      options: {
        inlineClassName: `embedded-code-scope embedded-code-${match[1].toLowerCase()}`,
        hoverMessage: { value: `${match[1].toUpperCase()} incorporado` },
      },
    })
  }
  return decorations
}
