import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ArtifactExplorerPanel } from './ArtifactExplorerPanel'
import type { ManagedArtifact } from '../../../types'

const managedArtifacts = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/transport/http/api', () => ({ api: {
  managedArtifacts,
  storage: vi.fn().mockResolvedValue(undefined),
  artifactURL: () => '/artifact',
} }))

function artifact(name: string, bundle: boolean): ManagedArtifact {
  return { session_id: 'session', project_path: '/project', artifact: { id: name, name, size: 20, bundle, direction: 'input', created_at: '2026-12-03T00:00:00Z' } } as ManagedArtifact
}

it('keeps bundles visible when an earlier files request comes back after the tab switch', async () => {
  let finishFiles!: (response: { artifacts: ManagedArtifact[] }) => void
  managedArtifacts
    .mockImplementationOnce(() => new Promise((resolve) => { finishFiles = resolve }))
    .mockResolvedValueOnce({ artifacts: [artifact('current-bundle.zip', true)] })

  render(<ArtifactExplorerPanel sessionId="session" onError={vi.fn()}/>)
  fireEvent.click(screen.getByRole('tab', { name: /Bundles/ }))
  expect(await screen.findByText('current-bundle.zip')).toBeTruthy()

  await act(async () => { finishFiles({ artifacts: [artifact('old-file.txt', false)] }) })
  expect(screen.getByText('current-bundle.zip')).toBeTruthy()
  expect(screen.queryByText('old-file.txt')).toBeNull()
})
