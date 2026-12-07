const MAX_DIAGNOSTIC_CHARS = 12_000
const secretField = /\b((?:[a-z\d_-]*[-_])?(?:api[_-]?key|secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|(?:access|refresh|session|auth)[_-]?token|token|secret(?:[_-]?key)?|password|passwd|cookie|credentials?))(["']?\s*[:=]\s*)(?:"[^"\r\n]*"?|'[^'\r\n]*'?|[^\s,;&}]+)/gi

export function formatErrorDiagnostic(message: string): string {
  const bounded = message.slice(0, MAX_DIAGNOSTIC_CHARS + 1)
  const sanitized = bounded
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[OCULTO]')
    .replace(/\b(Authorization|Proxy-Authorization|Cookie|Set-Cookie)(["']?\s*:\s*)[^\r\n]+/gi, '$1$2[OCULTO]')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9+/_=.-]+/gi, '$1 [OCULTO]')
    .replace(/(\b[a-z][a-z\d+.-]*:\/\/)[^\s/@]+@/gi, '$1[OCULTO]@')
    .replace(secretField, '$1$2[OCULTO]')
    .replace(/\b(?:sk-[a-z\d_-]{12,}|gh[pousr]_[a-z\d]{12,}|github_pat_[a-z\d_]{12,})\b/gi, '[OCULTO]')
    .replace(/\p{Cc}/gu, character => character === '\n' || character === '\t' ? character : '')
    .trim()

  const truncated = bounded.length > MAX_DIAGNOSTIC_CHARS || sanitized.length > MAX_DIAGNOSTIC_CHARS
  return sanitized.slice(0, MAX_DIAGNOSTIC_CHARS) + (truncated ? '\n[…]' : '')
}
