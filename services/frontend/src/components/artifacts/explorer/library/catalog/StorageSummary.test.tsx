import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StorageSummary } from './StorageSummary'

const usage = { total_bytes: 400, artifact_bytes: 60, archive_bytes: 120, context_bytes: 180, sandbox_bytes: 0, state_bytes: 40, orphan_bytes: 0, projects: [] }
const breakdown = 'Distribuição do armazenamento utilizado'

it('displays the measured composition of usage and omits unaccounted percentages', () => {
  const { rerender } = render(<StorageSummary storage={usage}/>)
  expect(screen.getByRole('list', { name: breakdown }).textContent).toContain('Contexto · 180 B')
  expect(screen.queryByRole('progressbar')).toBeNull()
  rerender(<StorageSummary storage={{ ...usage, total_bytes: 401 }}/>)
  expect(screen.queryByRole('list', { name: breakdown })).toBeNull()
  expect(screen.getByText('401 B')).toBeTruthy()
})
