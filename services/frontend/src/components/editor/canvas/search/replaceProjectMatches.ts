import { api } from '../../../../lib/transport/http/api'
import type { WorkspaceFile, WorkspaceSearchMatch } from '../../../../types'

export function replaceFileMatches(file: WorkspaceFile, matches: WorkspaceSearchMatch[], replacement: string) {
  const bom = file.content.startsWith('\uFEFF') ? 1 : 0
  const text = file.content.slice(bom)
  const lines = text.split(/\r\n|\r|\n/)
  const starts = [bom, ...Array.from(text.matchAll(/\r\n|\r|\n/g), (ending) => bom + ending.index + ending[0].length)]
  const chunks: string[] = []
  let cursor = 0
  const ordered = [...matches].sort((left, right) => left.line - right.line || left.column - right.column)
  for (const match of ordered) {
    const startLine = match.line - 1
    const endLine = (match.end_line ?? match.line) - 1
    const start = match.column - 1
    const end = match.end_column === undefined ? -1 : match.end_column - 1
    const startText = lines[startLine]
    const endText = lines[endLine]
    if (!match.sha256 || match.path !== file.path || match.sha256 !== file.sha256 ||
      startText === undefined || endText === undefined || start < 0 || start > startText.length ||
      end < 0 || end > endText.length || endLine < startLine || (endLine === startLine && end < start)) {
      throw new Error(`O ficheiro ${file.path} mudou. Pesquise novamente antes de substituir.`)
    }
    const startOffset = starts[startLine] + start
    if (startOffset < cursor) throw new Error('Os resultados sobrepõem-se. Pesquise novamente antes de substituir.')
    chunks.push(file.content.slice(cursor, startOffset), replacement)
    cursor = starts[endLine] + end
  }
  chunks.push(file.content.slice(cursor))
  return chunks.join('')
}

export async function replaceProjectMatches(sessionId: string, matches: WorkspaceSearchMatch[], replacement: string, {
  canWrite,
  onSaved,
}: {
  canWrite: (path: string, sha256: string) => boolean
  onSaved: (file: WorkspaceFile, previousSHA: string) => void
}) {
  const byFile = new Map<string, WorkspaceSearchMatch[]>()
  for (const match of matches) {
    const existing = byFile.get(match.path)
    if (existing) existing.push(match)
    else byFile.set(match.path, [match])
  }

  let replaced = 0
  const failures: string[] = []
  for (const [path, ranges] of byFile) {
    try {
      const file = await api.readFile(sessionId, path)
      const content = replaceFileMatches(file, ranges, replacement)
      if (!canWrite(path, file.sha256)) throw new Error('O ficheiro tem alterações pendentes ou precisa de ser reaberto.')
      if (content !== file.content) {
        const saved = await api.writeFile(sessionId, { path, content, sha256: file.sha256 })
        onSaved(saved, file.sha256)
      }
      replaced += ranges.length
    } catch (error) {
      failures.push(`${path} — ${error instanceof Error ? error.message : 'Falha ao substituir.'}`)
    }
  }
  return { replaced, failures }
}
