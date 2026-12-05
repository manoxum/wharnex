import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { WorkbenchDesk } from '../WorkbenchDesk'

beforeEach(() => localStorage.clear())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
it('adjusts width both ways, preserves the resident draft, restores width, and bounds smaller windows', () => {
  let available = 1200, resize = () => {}
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    if (this.hasAttribute('data-workbench-desk')) this.style.setProperty('--desk-navigation-width','224px')
    return { width: this.hasAttribute('data-workbench-desk') || this.classList.contains('workspace-surface-primary') ? available : 380, height: 700 } as DOMRect
  })
  vi.stubGlobal('ResizeObserver', class { constructor(private callback: () => void) {} observe(element: HTMLElement) { if (element.hasAttribute('data-workbench-desk') || element.classList.contains('workspace-surface-primary')) resize = this.callback } disconnect() {} })
  const props = { mode: 'agent' as const, activeTool: 'docker', assistant: true, onToggleAssistant: vi.fn(), editor: null, agent: <textarea aria-label="Draft" defaultValue="Keep prompt"/>, utility: null, left: null, right: null }
  const first = render(<WorkbenchDesk {...props}/>)
  const separator = screen.getByRole('separator', { name: 'Resize assistant width' })
  const width = () => Number(separator.getAttribute('aria-valuenow'))
  const draft = screen.getByRole('textbox')
  fireEvent.keyDown(separator, { key: 'ArrowLeft' })
  expect(width()).toBe(412)
  fireEvent.keyDown(separator, { key: 'ArrowRight' })
  expect(width()).toBe(388)
  expect(screen.getByRole('textbox')).toBe(draft)
  expect(draft).toHaveProperty('value', 'Keep prompt')
  first.unmount()
  const second = render(<WorkbenchDesk {...props}/>)
  expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('388')
  fireEvent.keyDown(screen.getByRole('separator'), { key: 'End' })
  expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('688')
  available = 540
  act(() => resize())
  expect(Number(screen.getByRole('separator').getAttribute('aria-valuenow'))).toBeLessThanOrEqual(308)
  second.rerender(<WorkbenchDesk {...props} mode="editor" activeTool=""/>)
  expect(screen.getByRole('textbox')).toHaveProperty('value', 'Keep prompt')
})
