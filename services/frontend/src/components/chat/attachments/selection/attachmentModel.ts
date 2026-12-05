import type { AttachmentInspection } from '../../../../types'
import type { AttachRules, ComposerDirective } from '../../../../lib/chat/composer/composerDirectives'
export function attachmentKey(directive: ComposerDirective) { return `${directive.kind}:${directive.kind === 'ref' ? directive.project : directive.path}` }
export function effectiveAttachmentRules(directive: ComposerDirective, inspection?: AttachmentInspection): AttachRules {
  return directive.rules || { autoExclude: inspection?.auto_exclude ?? true, include: inspection?.include || [], includeOverrides: inspection?.include_overrides || [], exclude: inspection?.exclude || [] }
}
export function uniquePatterns(values: string[]) { return [...new Set(values)] }
export function patternLines(value: string) { return uniquePatterns(value.split('\n').map(line => line.trim()).filter(Boolean)) }
export function formatAttachmentBytes(bytes: number) { if (bytes < 1024) return `${bytes} B`; const kib = bytes / 1024; return kib < 1024 ? `${kib.toFixed(1)} KiB` : `${(kib / 1024).toFixed(1)} MiB` }
