import { session, openTab } from './fixtures'
import { registerGitScenario } from './registerGitScenario'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { GitDrawer } from '../GitDrawer'
describe('Git releases', () => {
  registerGitScenario()
  it('lists tags and publishes a VERSION-based release from a remote branch modal', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')

    expect(screen.getByText('Tags e releases')).toBeTruthy()
    expect(screen.getByText('v1.2.96.0')).toBeTruthy()
    expect(screen.queryByText('Preparar uma nova release')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Nova release' }))

    const dialog = await screen.findByRole('dialog', { name: 'Criar nova release' })
    const publish = within(dialog).getByRole('button', { name: 'Criar tag e release' }) as HTMLButtonElement
    const branchSelect = within(dialog).getByRole('combobox', { name: 'Branch remota da release' })
    expect(within(branchSelect).queryByRole('option', { name: 'main' })).toBeNull()
    expect(within(branchSelect).getByRole('option', { name: 'origin/main' })).toBeTruthy()
    expect(within(branchSelect).getByRole('option', { name: 'origin/feature' })).toBeTruthy()
    expect(within(dialog).queryByRole('combobox', { name: 'Remoto da release' })).toBeNull()
    expect(within(dialog).getAllByText('v1.2.97.3').length).toBeGreaterThan(0)
    expect(publish.disabled).toBe(true)

    fireEvent.change(branchSelect, { target: { value: 'origin/main' } })
    const editor = within(dialog).getByRole('textbox', { name: 'Texto manual da release' })
    editor.innerHTML = '<strong>Release estável</strong>'
    fireEvent.input(editor)
    expect(publish.disabled).toBe(false)

    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Tag opcional da release' }), { target: { value: 'rc1' } })
    expect(within(dialog).getAllByText('v1.2.97.3-rc1').length).toBeGreaterThan(0)
    fireEvent.click(publish)

    await waitFor(() => expect(api.gitCreateRelease).toHaveBeenCalledWith('ses_1', {
      branch: 'origin/main', tag_suffix: 'rc1', title: '', body: '<strong>Release estável</strong>',
    }, ''))
  })

  it('allows an empty tag suffix and can delegate release-note writing to GPT for the remote branch', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')
    fireEvent.click(screen.getByRole('button', { name: 'Nova release' }))
    const dialog = await screen.findByRole('dialog', { name: 'Criar nova release' })
    fireEvent.change(within(dialog).getByRole('combobox', { name: 'Branch remota da release' }), { target: { value: 'origin/main' } })
    expect((within(dialog).getByRole('textbox', { name: 'Tag opcional da release' }) as HTMLInputElement).value).toBe('')
    expect(within(dialog).getAllByText('v1.2.97.3').length).toBeGreaterThan(0)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gerar com GPT' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gerar notas da branch' }))
    await waitFor(() => expect(api.gitGenerateReleaseNotes).toHaveBeenCalledWith('ses_1', 'origin/main', ''))
    expect((await screen.findByRole('textbox', { name: 'Notas de release geradas pelo GPT' }) as HTMLTextAreaElement).value).toContain('Novidades')
  })


})
