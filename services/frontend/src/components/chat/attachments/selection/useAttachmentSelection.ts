import { useEffect, useMemo, useState } from 'react'
import { api } from '../../../../lib/transport/http/api'
import type { AttachmentInspection, ContextInventoryEntry } from '../../../../types'
import { canonicalDirective, parseDirectives, removeDirective, renderAttachValue, renderRefValue, type AttachRules } from '../../../../lib/chat/composer/composerDirectives'
import { attachmentKey, effectiveAttachmentRules, patternLines, uniquePatterns } from './attachmentModel'
export type AttachmentSelectionProps = { sessionId: string; message: string; onMessage: (next: string) => void; onClose: () => void; initialPath?: string; initialKind?: 'attach' | 'ref' }
export function useAttachmentSelection({ sessionId, message, onMessage, onClose, initialPath, initialKind }: AttachmentSelectionProps) {
  const attachments = useMemo(() => parseDirectives(message).filter(item => item.kind === 'attach' || item.kind === 'ref'), [message])
  const initialKey = initialPath ? `${initialKind || 'attach'}:${initialPath}` : ''
  const [selectedKey, setSelectedKey] = useState(initialKey || (attachments[0] ? attachmentKey(attachments[0]) : ''))
  const selected = attachments.find(item => attachmentKey(item) === selectedKey) || attachments[0]
  const [inspection, setInspection] = useState<AttachmentInspection>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [revision, setRevision] = useState(0)
  const [includeText, setIncludeText] = useState('')
  const [excludeText, setExcludeText] = useState('')
  useEffect(() => { if (initialPath) setSelectedKey(`${initialKind || 'attach'}:${initialPath}`) }, [initialKind, initialPath])
  useEffect(() => {
    let cancelled = false
    setInspection(undefined); setError('')
    if (!selected) { setLoading(false); return }
    const marker = canonicalDirective(selected)
    const directive = parseDirectives(marker)[0]
    setIncludeText(directive.rules?.include.join('\n') || '')
    setExcludeText(directive.rules?.exclude.join('\n') || '')
    setLoading(true)
    const request = directive.kind === 'ref' ? api.referenceInspection(sessionId, marker) : api.attachmentInspection(sessionId, marker)
    void request.then(next => {
      if (cancelled) return
      setInspection(next)
      if (directive.kind === 'ref' && !directive.rules) { setIncludeText(next.include.join('\n')); setExcludeText(next.exclude.join('\n')) }
    }).catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not inspect this attachment.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [sessionId, selected?.kind, selected?.value, revision])
  const rules = selected ? effectiveAttachmentRules(selected, inspection) : undefined
  function writeRules(next: AttachRules) {
    if (!selected) return
    const target = selected.kind === 'ref' ? (selected.path ? `${selected.project}/${selected.path}` : selected.project) : selected.path
    const value = selected.kind === 'ref' ? renderRefValue(target, next) : renderAttachValue(target, next)
    const marker = canonicalDirective({ kind: selected.kind, value })
    // The marker's exact range is authoritative, including duplicate paths with different rules.
    onMessage(message.slice(0, selected.start) + marker + message.slice(selected.end))
  }
  function applyPatterns() { if (rules) writeRules({ ...rules, include: patternLines(includeText), exclude: patternLines(excludeText) }) }
  function selectEntry(entry: ContextInventoryEntry, action: 'include' | 'exclude') {
    if (!rules || entry.configurable === false || loading) return
    const pattern = entry.kind === 'directory' ? `${entry.path.replace(/\/$/, '')}/**` : entry.path
    writeRules(action === 'exclude' ? { ...rules, exclude: uniquePatterns([...rules.exclude, pattern]) }
      : { ...rules, includeOverrides: uniquePatterns([...rules.includeOverrides, pattern]), exclude: rules.exclude.filter(value => value !== pattern) })
  }
  function remove() { if (selected) { onMessage(removeDirective(message, selected)); if (attachments.length <= 1) onClose() } }
  return { attachments, selected, selectedKey: selected ? attachmentKey(selected) : '', setSelectedKey, inspection, error, loading, rules, includeText, excludeText, setIncludeText, setExcludeText, writeRules, applyPatterns, selectEntry, remove, refresh: () => setRevision(value => value + 1) }
}
export type AttachmentSelection = ReturnType<typeof useAttachmentSelection>
