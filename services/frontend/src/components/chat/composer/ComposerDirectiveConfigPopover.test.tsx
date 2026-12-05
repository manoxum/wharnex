import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ComposerDirectiveConfigPopover } from './ComposerDirectiveConfigPopover'
import { parseDirectives } from '../../../lib/chat/composer/composerDirectives'
it('keeps editing and removal anchored inside the viewport near its lower-right corner', () => {
  const directive = parseDirectives('@{[file]src/index.ts}')[0]
  const edit = vi.fn(), remove = vi.fn(), close = vi.fn()
  const { rerender } = render(<ComposerDirectiveConfigPopover directive={directive} anchor={{ left: window.innerWidth - 12, width: 20, top: window.innerHeight - 30, bottom: window.innerHeight - 10 }} onEdit={edit} onRemove={remove} onClose={close}/>)
  const dialog = screen.getByRole('dialog')
  expect(parseFloat(dialog.style.left)).toBeLessThanOrEqual(window.innerWidth - 288)
  expect(parseFloat(dialog.style.top)).toBeGreaterThanOrEqual(8)
  expect(dialog.className).toContain('bg-whx-elevated')
  fireEvent.click(screen.getByRole('button', { name: /Editar|Edit/ }))
  expect(edit).toHaveBeenCalledWith(directive); expect(close).toHaveBeenCalledOnce()
  rerender(<ComposerDirectiveConfigPopover directive={directive} anchor={{ left: 8, width: 20, top: 30, bottom: 50 }} onEdit={edit} onRemove={remove} onClose={close}/>)
  fireEvent.click(screen.getByRole('button', { name: /Remover|Remove/ }))
  expect(remove).toHaveBeenCalledWith(directive)
})
