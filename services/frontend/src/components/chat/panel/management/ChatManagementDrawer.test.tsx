import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChatManagementDrawer } from '../ChatManagementDrawer'

const chat = { id: 'saved-1', sessionId: 'session-1', title: 'Plano Atlas', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', savedAt: '2026-12-02T10:00:00Z' }
describe('chat management workspace', () => {
  it('filters conversations and restores the complete list when the search is cleared', () => {
    render(<ChatManagementDrawer onRename={undefined} onGenerate={undefined} projectPath="/workspace/atlas" savedChats={[chat]} archivedChats={[]} busy={false} onClose={vi.fn()} onRestoreArchived={vi.fn()} onDeleteArchived={vi.fn()}/> )
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'orion' } })
    expect(screen.queryByText('Plano Atlas')).toBeNull()
    expect(screen.getByText('Nenhum resultado')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Limpar pesquisar/ }))
    expect(screen.getByText('Plano Atlas')).toBeTruthy()
  })
  it('separates reading from reactivation and archive actions', () => {
    const restore = vi.fn(), archive = vi.fn()
    render(<ChatManagementDrawer onRename={undefined} onGenerate={undefined} projectPath="/workspace/atlas" savedChats={[chat]} archivedChats={[]} busy={false} onClose={vi.fn()} onRestoreSaved={restore} onArchiveSaved={archive} onRestoreArchived={vi.fn()} onDeleteArchived={vi.fn()}/> )
    fireEvent.click(screen.getByRole('button', { name: 'Pré-visualização de Plano Atlas' }))
    expect(screen.getByRole('dialog', { name: 'Pré-visualização de Plano Atlas' })).toBeTruthy()
    expect(restore).not.toHaveBeenCalled()
    expect(archive).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Reativar chat' }))
    expect(restore).toHaveBeenCalledWith('saved-1')
    expect(archive).not.toHaveBeenCalled()
  })
})
