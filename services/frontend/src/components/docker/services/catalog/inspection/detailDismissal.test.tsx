import { fireEvent, render, screen, waitFor, within, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { DockerOverview, Session } from '../../../../../types'
import { api } from '../../../../../lib/transport/http/api'
import { translate as uiText } from '../../../../../lib/workspace/localization'
import { DockerServicesPanel } from '../../DockerServicesPanel'

const data: DockerOverview = {
  containers: [{ id: 'web', name: 'web', image: 'web:latest', state: 'running', status: 'Up' }], compose_projects: [],
  images: [{ id: 'img', repository: 'web', tag: 'latest', size: '1 MB' }],
  volumes: [{ name: 'data', driver: 'local' }], networks: [{ name: 'app', id: 'net', driver: 'bridge' }], refreshed_at: '',
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.removeItem('whx.docker.category') })
function setup() {
  const overview = vi.spyOn(api, 'dockerOverview').mockResolvedValue(data)
  const remove = vi.spyOn(api, 'dockerResourceRemove')
  const onClose = vi.fn()
  render(<DockerServicesPanel session={{ id: 's' } as Session} onClose={onClose} onError={vi.fn()}/>)
  return { overview, remove, onClose }
}

it('closes details without closing Docker or mutating resources, and refresh does not reopen them', async () => {
  const { overview, remove, onClose } = setup()
  const close = await screen.findByRole('button', { name: uiText('Fechar detalhes') })
  fireEvent.click(close)
  expect(screen.queryByRole('complementary', { name: uiText('Resource details') })).toBeNull()
  expect(screen.getByRole('searchbox')).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('searchbox'))
  fireEvent.click(screen.getByRole('button', { name: uiText('Atualizar Docker') }))
  await waitFor(() => expect(overview).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('button', { name: uiText('Fechar detalhes') })).toBeNull()
  expect(remove).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

it('can reopen and close every resource kind with Escape while restoring focus', async () => {
  setup()
  await screen.findByRole('button', { name: uiText('Fechar detalhes') })
  for (const [category, row] of [['Networks', 'Ver detalhes da rede app'], ['Volumes', 'Ver detalhes do volume data'], ['Images', 'Ver detalhes da imagem web:latest'], ['Containers', 'Ver detalhes do container web']]) {
    fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${uiText(category)}`) }))
    const button = screen.getByRole('button', { name: row })
    button.focus()
    fireEvent.click(button)
    const detail = screen.getByRole('complementary', { name: uiText('Resource details') })
    const close = within(detail).getByRole('button', { name: uiText('Fechar detalhes') })
    close.focus()
    fireEvent.keyDown(close, { key: 'Escape' })
    expect(screen.queryByRole('complementary', { name: uiText('Resource details') })).toBeNull()
    expect(document.activeElement).toBe(button)
  }
})

it('toggles the inspector by clicking the selected resource again', async () => {
  setup()
  await screen.findByRole('button', { name: uiText('Fechar detalhes') })
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${uiText('Networks')}`) }))
  const row = screen.getByRole('button', { name: 'Ver detalhes da rede app' })
  row.focus()
  fireEvent.click(row)
  expect(row.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(row)
  expect(row.getAttribute('aria-pressed')).toBe('false')
  expect(screen.queryByRole('complementary', { name: uiText('Resource details') })).toBeNull()
  fireEvent.click(row)
  expect(screen.getByRole('complementary', { name: uiText('Resource details') })).toBeTruthy()
})
