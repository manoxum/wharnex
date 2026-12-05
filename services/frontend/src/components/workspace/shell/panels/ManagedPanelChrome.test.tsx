import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { setLocalePreference } from '../../../../lib/workspace/localization'
import { ManagedPanelChrome } from './ManagedPanelChrome'
import { PanelOptions } from './PanelOptions'
import { IconButton, PanelHeader } from '../../../presentation/workbench'

beforeEach(() => setLocalePreference('pt'))

it('keeps refresh in the shared bar and moves only the header close action into its menu', () => {
  const refresh = vi.fn(), close = vi.fn(), localClose = vi.fn()
  render(<ManagedPanelChrome label="Git" options={<PanelOptions label="Git" scale={1} onScale={vi.fn()} onClose={close}/>}>
    <section><PanelHeader title="Git" actions={<><IconButton label="Refresh Git" icon="refresh" onClick={refresh}/><IconButton label="Old header close" icon="close" onClick={close}/></>}/>
      <IconButton label="Close preview" icon="close" onClick={localClose}/>
    </section>
  </ManagedPanelChrome>)
  const bar = screen.getByRole('toolbar', { name: 'Ferramentas do painel Git' })
  fireEvent.click(within(bar).getByRole('button', { name: 'Refresh Git' }))
  expect(refresh).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'Old header close' })).toBeNull()
  expect(screen.getByRole('heading', { name: 'Git' }).className).toBe('sr-only')
  fireEvent.click(screen.getByRole('button', { name: 'Close preview' }))
  expect(localClose).toHaveBeenCalledOnce()
  fireEvent.click(within(bar).getByRole('button', { name: 'Opções do painel Git' }))
  fireEvent.click(screen.getByRole('button', { name: /Fechar painel|Close panel/ }))
  expect(close).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).toBeNull()
})
