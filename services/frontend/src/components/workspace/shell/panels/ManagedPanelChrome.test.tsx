import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { setLocalePreference } from '../../../../lib/workspace/localization'
import { ManagedPanelChrome } from './ManagedPanelChrome'
import { WorkbenchTabs } from '../../../presentation/tabs'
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

it('removes destination title rows and keeps actions in the component tabs', () => {
  const refresh = vi.fn()
  const view = render(<ManagedPanelChrome label="UI Lab" options={<button>Panel options</button>}>
    <section><PanelHeader title="UI Lab" actions={<button onClick={refresh}>Refresh tests</button>}/>
      <WorkbenchTabs label="UI Lab areas" value="tests" onChange={vi.fn()} items={[{id:'tests', label:'Tests', icon:'flask'}]}/>
    </section>
  </ManagedPanelChrome>)
  const slot = view.container.querySelector('[data-panel-toolbar-slot]') as HTMLElement
  expect(within(slot).getByRole('button', {name:'Panel options'})).toBeTruthy()
  fireEvent.click(within(slot).getByRole('button', {name:'Refresh tests'}))
  expect(refresh).toHaveBeenCalledOnce()
  expect(view.container.querySelector('[data-panel-chrome] span')).toBeNull()
  expect(view.container.querySelector('[data-panel-inline-fallback]')).toHaveProperty('hidden',true)
  view.rerender(<ManagedPanelChrome preserveTitle label="Project explorer" options={<button>Explorer options</button>}><section>Files</section></ManagedPanelChrome>)
  expect(screen.getByText('Project explorer')).toBeTruthy()
  expect(screen.getByRole('toolbar').contains(screen.getByText('Project explorer'))).toBe(true)
})

it('preserves an open options menu when a lazy tool supplies its toolbar slot', async () => {
  const maximize = vi.fn()
  const tool = (loaded: boolean) => <ManagedPanelChrome label="UI Lab" options={<PanelOptions label="UI Lab" scale={1} onScale={vi.fn()} onMaximize={maximize}/>}>
    <section>{loaded ? <WorkbenchTabs label="UI Lab areas" value="tests" onChange={vi.fn()} items={[{ id: 'tests', label: 'Tests', icon: 'flask' }]}/> : <p>Loading tests</p>}</section>
  </ManagedPanelChrome>
  const view = render(tool(false))
  const trigger = screen.getByRole('button', { name: 'Opções do painel UI Lab' })
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Opções do painel UI Lab' })
  view.rerender(tool(true))
  await waitFor(() => expect(view.container.querySelector('[data-panel-toolbar-slot]')?.contains(screen.getByRole('button', { name: 'Opções do painel UI Lab' }))).toBe(true))
  expect(screen.getByRole('dialog', { name: 'Opções do painel UI Lab' })).toBe(dialog)
  expect(screen.getByRole('button', { name: 'Opções do painel UI Lab' })).toBe(trigger)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Maximizar painel' }))
  expect(maximize).toHaveBeenCalledOnce()
})
