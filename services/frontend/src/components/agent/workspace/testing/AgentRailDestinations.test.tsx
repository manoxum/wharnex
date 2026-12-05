import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import './setup'
import { props, session } from './fixtures'

it('opens the global file library from the left workspace rail', async () => {
    vi.spyOn(api, 'managedArtifacts').mockResolvedValue({ artifacts: [] })
    vi.spyOn(api, 'storage').mockResolvedValue({ total_bytes: 0, state_bytes: 0, context_bytes: 0, sandbox_bytes: 0, artifact_bytes: 0, archive_bytes: 0, orphan_bytes: 0, projects: [] })
    const rendered = render(props().element)
    const rail = screen.getByRole('complementary', { name: 'Ferramentas do workspace' })
    const libraryButton = within(rail).getByRole('button', { name: 'Biblioteca de ficheiros' })

    fireEvent.click(libraryButton)

    expect(await screen.findByText('Todos os artefactos guardados', {}, { timeout: 5000 })).toBeTruthy()
    expect(rendered.container.querySelector('.agent-drawer .file-library-panel')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Opções do painel Biblioteca de ficheiros' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fechar painel' }))
    expect(screen.queryByText('Todos os artefactos guardados')).toBeNull()
  })

it('keeps self-evolution status out of the Agent rail while preserving its evidence action', async () => {
    const normal = props()
    const rendered = render(normal.element)
    expect(screen.queryByText('WHX · AUTO-EVOLUÇÃO')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Logs de auto-evolução' })).toBeNull()

    const self = { ...session(), self_evolution: true }
    vi.spyOn(api, 'evolutionEvidence').mockResolvedValue({ events: [], counts: {}, projects: [], categories: [], total: 0, truncated: false, knowledge: [], knowledge_counts: {}, knowledge_categories: [], knowledge_total: 0, knowledge_truncated: false })
    rendered.rerender(props(self).element)
    expect(screen.queryByText('WHX · AUTO-EVOLUÇÃO')).toBeNull()
    const agentAreas = screen.getByRole('tablist', { name: 'Áreas do Agent' })
    expect(agentAreas.closest('.agent-chat-fixed-tools')).toBeTruthy()
    expect(agentAreas.closest('.agent-chat-switcher')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'ChatGPT' })).toBeNull()
    expect(agentAreas.querySelector('[aria-label="ChatGPT"]')).toBeNull()
    expect(agentAreas.querySelector('[aria-label="Plano"]')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Logs de auto-evolução' }))
    expect(await screen.findByText('não tratados', {}, { timeout: 5000 })).toBeTruthy()
  })
