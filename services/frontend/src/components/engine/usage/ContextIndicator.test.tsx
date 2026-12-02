import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ContextIndicator } from './ContextIndicator'
it('makes the used context indicator compact the native session only on an explicit idle action', () => {
  const onCompact = vi.fn()
  const context = { percent: 83, used: 83, window: 100, tone: 'warn' as const }
  const view = render(<ContextIndicator context={context} onCompact={onCompact} canCompact={false}/>)
  const button = screen.getByRole('button', { name: 'Compactar contexto da CLI' })
  expect(button).toHaveProperty('disabled', true)
  fireEvent.click(button)
  expect(onCompact).not.toHaveBeenCalled()
  view.rerender(<ContextIndicator context={context} onCompact={onCompact} canCompact/>)
  fireEvent.click(button)
  expect(onCompact).toHaveBeenCalledOnce()
  expect(screen.getByRole('meter', { name: 'Uso do contexto' }).getAttribute('aria-valuenow')).toBe('83')
})
