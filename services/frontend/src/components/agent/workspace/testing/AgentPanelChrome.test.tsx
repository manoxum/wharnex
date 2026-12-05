import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import './setup'
import { props } from './fixtures'

it('keeps required panel controls in one shared in-flow toolbar', async () => {
    vi.spyOn(api, 'listFiles').mockResolvedValue({ files: [] })
    vi.spyOn(api, 'gitOverview').mockResolvedValue({ available: false, pending: [] } as never)
    const { container } = render(props().element)

    fireEvent.click(screen.getByTitle('Explorador do projeto'))
    const toolbar = await screen.findByRole('toolbar', { name: 'Ferramentas do painel Explorador do projeto' })
    // The toolbar holds one options menu; text size lives inside it, and the explorer reloads itself rather than through the menu.
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Opções do painel Explorador do projeto' }))
    const options = await screen.findByRole('button', { name: 'Diminuir texto do painel Explorador do projeto' })
    expect(options).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Aumentar texto do painel Explorador do projeto' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Recarregar painel Explorador do projeto' })).toBeNull()

    const drawer = container.querySelector('.workspace-side-drawer') as HTMLElement
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar texto do painel Explorador do projeto' }))
    expect(drawer.style.getPropertyValue('--workspace-panel-font-scale')).toBe('1.1')
    expect(JSON.parse(localStorage.getItem('whx.workspace.panel-font-scales.v1:primary') || '{}').project).toBe(1.1)

    await waitFor(() => expect(api.listFiles).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Fechar painel' }))
    await waitFor(() => expect(container.querySelector('.agent-drawer')).toBeNull())
  })

it('keeps the left panel open across attention routing and offers every drawer a close control', async () => {
    // Attention used to dismiss the drawer, so an alert arriving while the
    // operator read the runtime or Git view pulled it out from under them.
    const view = props()
    const { container, rerender } = render(<view.Harness />)
    fireEvent.click(screen.getByTitle('Explorador do projeto'))
    await waitFor(() => expect(container.querySelector('.agent-drawer')).toBeTruthy())
    expect(screen.getByRole('button', { name: 'Opções do painel Explorador do projeto' })).toBeTruthy()

    // Same harness instance: attention arriving must not dismiss the panel.
    rerender(<view.Harness nonce={9} />)
    expect(container.querySelector('.agent-drawer')).toBeTruthy()
    rerender(<view.Harness recoveryTab="terminal" />)
    expect(container.querySelector('.agent-drawer')).toBeTruthy()

    // Only the explicit control dismisses it.
    fireEvent.click(screen.getByRole('button', { name: 'Opções do painel Explorador do projeto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fechar painel' }))
    await waitFor(() => expect(container.querySelector('.agent-drawer')).toBeNull())
  })
