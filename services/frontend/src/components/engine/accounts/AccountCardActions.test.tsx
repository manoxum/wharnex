import { registerPortugueseAccountFixture } from './testing/accountLocaleFixture'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AccountCardActions } from './AccountCardActions'
it('keeps the active state distinct and asks before destructive account actions', () => {
  const onLogout = vi.fn(), onRemove = vi.fn()
  render(<AccountCardActions label="Trabalho" online inUse canUse onUse={vi.fn()} onLogin={vi.fn()} onEdit={vi.fn()} onExport={vi.fn()} onLogout={onLogout} onRemove={onRemove}/>)
  expect(screen.getByRole('group', { name: 'Ações da conta Trabalho' })).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe('Em uso')
  fireEvent.click(screen.getByRole('button', { name: 'Remover' }))
  expect(onRemove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }))
  expect(onRemove).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }))
  fireEvent.blur(screen.getByRole('button', { name: 'Confirmar saída' }), { relatedTarget: document.body })
  expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeTruthy()
  expect(onLogout).not.toHaveBeenCalled()
})


it('disables using an unauthenticated profile even when the current chat uses its CLI', () => {
  const onUse = vi.fn()
  render(<AccountCardActions label="Trabalho" online={false} inUse={false} canUse onUse={onUse} onLogin={vi.fn()}/>)
  const use = screen.getByRole('button', { name: 'Usar neste chat' }) as HTMLButtonElement
  expect(use.disabled).toBe(true)
  fireEvent.click(use)
  expect(onUse).not.toHaveBeenCalled()
})

registerPortugueseAccountFixture()
