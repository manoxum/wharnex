import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { EngineControl } from '../EngineControl'

afterEach(() => { cleanup(); localStorage.clear() })
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Configurações da CLI' }))
const chooseSonnet = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Modelo da CLI' }))
  fireEvent.click(screen.getByRole('option', { name: 'Sonnet' }))
}
it('discards a draft when dismissed and applies model and effort together', async () => {
  const apply = vi.fn().mockResolvedValue(undefined)
  render(<EngineControl engine="claude" onCliSettings={apply}/>)
  open(); chooseSonnet()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(apply).not.toHaveBeenCalled()
  open()
  expect(screen.getByRole('button', { name: 'Modelo da CLI' }).textContent).toContain('Predefinido')
  chooseSonnet()
  fireEvent.click(screen.getByRole('button', { name: 'Esforço da CLI' }))
  fireEvent.click(screen.getByRole('option', { name: /^Alto/ }))
  expect(apply).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Aplicar'))
  expect(apply).toHaveBeenCalledTimes(1)
  expect(apply).toHaveBeenCalledWith({ account: 'default', model: 'sonnet', effort: 'high', subagentModel: '', subagentEffort: '', permission: 'full' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
it('retains the draft and error after an application failure', async () => {
  render(<EngineControl engine="claude" onCliSettings={vi.fn().mockRejectedValue(new Error('Transferência indisponível'))}/>)
  open(); chooseSonnet(); fireEvent.click(screen.getByText('Aplicar'))
  expect((await screen.findByRole('alert')).textContent).toContain('Transferência indisponível')
  expect(screen.getByRole('button', { name: 'Modelo da CLI' }).textContent).toContain('Sonnet')
  expect(screen.getByRole('dialog')).toBeTruthy()
})
