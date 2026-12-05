import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StorageSummary } from './StorageSummary'
import { ArtifactExplorerPanel } from '../../ArtifactExplorerPanel'
import type { BackendStorageUsage } from '../../../../../types'

vi.mock('../../../../../lib/transport/http/api', () => ({ api: {
  managedArtifacts: () => new Promise(() => {}),
  storage: () => new Promise(() => {}),
} }))
afterEach(cleanup)

it('keeps missing measurements unknown instead of inventing zero or available capacity', () => {
  const view = render(<StorageSummary storage={{ total_bytes: 8192 } as BackendStorageUsage}/>)
  expect(screen.getByText('8 KB')).toBeTruthy()
  expect(screen.getAllByText('—')).toHaveLength(3)
  expect(view.container.textContent).not.toMatch(/livre|disponível|capacidade/i)
})

it('shows only loading until the library collection resolves', () => {
  render(<ArtifactExplorerPanel sessionId="test" onError={vi.fn()}/>)
  expect(screen.getByLabelText('A carregar biblioteca de ficheiros')).toBeTruthy()
  expect(screen.queryByText('Nenhum ficheiro')).toBeNull()
})
