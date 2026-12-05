import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ComposerProjectFrame } from './ComposerProjectFrame'

afterEach(() => vi.unstubAllGlobals())

function setup(reduced = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  const view = render(<>
    <button>Outside</button>
    <ComposerProjectFrame projectPath="/workspace/demo" empty typing={false}
      height={200} onHeight={vi.fn()} contentKey="" onSubmit={vi.fn()}>
      <input aria-label="Draft"/>
      <button>Send</button>
    </ComposerProjectFrame>
  </>)
  const highlight = view.container.querySelector('span[aria-hidden]') as HTMLElement
  const cancel = vi.fn()
  const animate = vi.fn(() => ({ cancel }))
  highlight.animate = animate as unknown as typeof highlight.animate
  return { ...view, animate, cancel, highlight }
}

it('highlights only on entry, keeps focus and cancels the animation on unmount', () => {
  const { animate, cancel, unmount, highlight } = setup()
  screen.getByRole('button', { name: 'Outside' }).focus()
  screen.getByRole('textbox').focus()
  expect(animate).toHaveBeenCalledOnce()
  expect(document.activeElement).toBe(screen.getByRole('textbox'))
  expect(highlight.className).toContain('pointer-events-none')
  expect(highlight.className).toContain('absolute inset-0')
  screen.getByRole('button', { name: 'Send' }).focus()
  expect(animate).toHaveBeenCalledOnce()
  screen.getByRole('button', { name: 'Outside' }).focus()
  screen.getByRole('textbox').focus()
  expect(animate).toHaveBeenCalledTimes(2)
  expect(cancel).toHaveBeenCalledOnce()
  unmount()
  expect(cancel).toHaveBeenCalledTimes(2)
})

it('does not animate on window focus or when reduced motion is requested', () => {
  const { animate } = setup(true)
  fireEvent(window, new Event('focus'))
  expect(animate).not.toHaveBeenCalled()
  screen.getByRole('textbox').focus()
  expect(animate).not.toHaveBeenCalled()
})

it('does not animate on window focus even with motion enabled', () => {
  const { animate } = setup()
  fireEvent(window, new Event('focus'))
  expect(animate).not.toHaveBeenCalled()
  expect(document.querySelector('[data-project-focus-splash]')).toBeNull()
})
