import { useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ComposerFrame, ComposerFoldButton } from './index'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('preserves expanded height when an old resize callback arrives after folding', () => {
  const callbacks: ResizeObserverCallback[] = []
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { callbacks.push(callback) }
    observe() {}
    disconnect() {}
  })
  function Harness() {
    const [height, setHeight] = useState(300)
    return <ComposerFrame height={height} onHeight={setHeight} contentKey="" onSubmit={(event) => event.preventDefault()}>
      <div className="composer-scroll-area"/><div className="composer-footer"><ComposerFoldButton/></div>
    </ComposerFrame>
  }
  const { container } = render(<Harness/>)
  const originalObserver = callbacks[0]
  const form = container.querySelector('form')!
  vi.spyOn(form, 'getBoundingClientRect').mockReturnValue({ height: 48 } as DOMRect)
  fireEvent.click(screen.getByRole('button', { name: 'Recolher composer' }))
  act(() => originalObserver([], {} as ResizeObserver))
  fireEvent.click(screen.getByRole('button', { name: 'Expandir composer' }))
  expect(form.style.height).toBe('300px')
})
