import { expect, it } from 'vitest'
import { formatErrorDiagnostic } from './errorDiagnostic'

it('masks credential headers, assignments, URL credentials and private keys', () => {
  const input = [
    'HTTP 403',
    'Authorization: Bearer test-bearer',
    'Cookie: session=private-cookie; another=hidden',
    'https://user:secret@example.test/log?access_token=one&job=42',
    'AWS_SECRET_ACCESS_KEY=not-for-sharing',
    '-----BEGIN PRIVATE KEY-----',
    'example-private-key',
    '-----END PRIVATE KEY-----',
  ].join('\n')
  expect(formatErrorDiagnostic(input)).toBe([
    'HTTP 403',
    'Authorization: [OCULTO]',
    'Cookie: [OCULTO]',
    'https://[OCULTO]@example.test/log?access_token=[OCULTO]&job=42',
    'AWS_SECRET_ACCESS_KEY=[OCULTO]',
    '[OCULTO]',
  ].join('\n'))
})

it('bounds copied diagnostics and keeps the first actionable lines', () => {
  const diagnostic = formatErrorDiagnostic(`Failed to open file manager\n${'x'.repeat(20_000)}`)
  expect(diagnostic.startsWith('Failed to open file manager')).toBe(true)
  expect(diagnostic.length).toBeLessThan(12_010)
  expect(diagnostic.endsWith('[…]')).toBe(true)
})
