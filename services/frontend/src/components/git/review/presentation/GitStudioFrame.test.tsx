import { translate as uiText } from '../../../../lib/workspace/localization'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { GitStudioFrame } from './GitStudioFrame'
afterEach(() => { cleanup(); localStorage.removeItem('wharnex.git.file-list-width') })
it('grows the Git inventory again after reaching minimum and remembers its width', () => {
  const view = render(<GitStudioFrame reviewing><p>Files</p></GitStudioFrame>)
  const handle = screen.getByRole('separator', { name: uiText('Resize Git file list') })
  fireEvent.keyDown(handle, { key: 'Home' }); expect(handle.getAttribute('aria-valuenow')).toBe('260')
  fireEvent.keyDown(handle, { key: 'ArrowRight' }); expect(handle.getAttribute('aria-valuenow')).toBe('276')
  fireEvent.keyDown(handle, { key: 'End' }); expect(handle.getAttribute('aria-valuenow')).toBe('696')
  view.unmount(); render(<GitStudioFrame reviewing><p>Files</p></GitStudioFrame>)
  expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('696')
})
it('omits the review divider outside the changes view', () => {
  render(<GitStudioFrame reviewing={false}><p>History</p></GitStudioFrame>)
  expect(screen.queryByRole('separator')).toBeNull()
})
