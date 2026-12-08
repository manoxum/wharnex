import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { editorHistoryApi } from '../../../../lib/transport/http/editor-history'
import { EditorHistorySettings } from './EditorHistorySettings'

it('loads and saves a distinct retention period for editor versions', async () => {
  const settings = vi.spyOn(editorHistoryApi, 'settings').mockResolvedValue({ retention_days: 30 })
  const save = vi.spyOn(editorHistoryApi, 'saveSettings').mockResolvedValue({ retention_days: 14 })
  try {
    render(<EditorHistorySettings/>)
    const input = await screen.findByDisplayValue('30')
    fireEvent.change(input, { target: { value: '14' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar retenção' }))
    expect(save).toHaveBeenCalledWith(14)
    expect(await screen.findByText('Retenção do histórico local guardada.')).toBeTruthy()
  } finally {
    settings.mockRestore()
    save.mockRestore()
  }
})
