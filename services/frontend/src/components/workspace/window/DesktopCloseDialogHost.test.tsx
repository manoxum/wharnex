import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DesktopCloseDialogHost } from './DesktopCloseDialogHost'
import { api } from '../../../lib/transport/http/api'
import type { TerminalRuntimeRecord } from '../../terminal/runtime/terminalRuntime'

type Prompt = { projectPath: string; projectName: string; hasProject: boolean }

let publishPrompt: (payload: Prompt) => void = () => {}
const resolveClose = vi.fn(async (action: string) => ({ ok: true, action }))
const acknowledgeClose = vi.fn(async () => ({ ok: true }))
const closeTerminal = vi.spyOn(api, 'closeTerminal').mockResolvedValue(undefined)

beforeEach(() => {
  resolveClose.mockClear()
  acknowledgeClose.mockClear()
  closeTerminal.mockClear()
  Object.defineProperty(window, 'wharnessDesktop', {
    configurable: true,
    value: {
      windows: {
        onCloseConfirmation: (callback: (payload: Prompt) => void) => { publishPrompt = callback; return () => {} },
        acknowledgeClose,
        resolveClose,
      },
    },
  })
})

afterEach(() => {
  cleanup()
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: undefined })
})

async function openDialog(terminals: TerminalRuntimeRecord[] = []) {
  render(<DesktopCloseDialogHost terminals={terminals} />)
  act(() => publishPrompt({ projectPath: '/workspace/alpha', projectName: 'alpha', hasProject: true }))
  expect(screen.getByRole('alertdialog').textContent).toContain('Close Wharnex?')
}

describe('DesktopCloseDialogHost', () => {
  it('renders a themed application modal that blocks native ChatGPT surfaces', async () => {
    await openDialog()
    const dialog = screen.getByRole('alertdialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.textContent).toContain('Keep running in background')
    expect(dialog.textContent).toContain('Close this window')
    expect(dialog.textContent).toContain('Save session and quit')
  })

  it.each([
    ['Keep running in background', 'background'],
    ['Close this window', 'close-window'],
    ['Save session and quit', 'close-all'],
    ['Cancel', 'cancel'],
  ])('sends %s through the trusted close channel', async (label, action) => {
    await openDialog()
    const radio = screen.queryByRole('radio', { name: label }); if (radio) fireEvent.click(radio)
    fireEvent.click(screen.getByRole('button', { name: label }))
    await waitFor(() => expect(resolveClose).toHaveBeenCalledWith(action))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })


  const running: TerminalRuntimeRecord[] = [{ projectPath: '/workspace/alpha', sessionID: 'ses-alpha', terminalID: 'pty_alpha', status: 'connected' }]

  it('keeps terminal processes running and asks nothing more when closing the window', async () => {
    await openDialog(running)
    expect(screen.getByRole('alertdialog').textContent).toContain('Há 1 processo em execução num terminal')
    fireEvent.click(screen.getByRole('radio', { name: 'Close this window' })); fireEvent.click(screen.getByRole('button', { name: 'Close this window' }))
    await waitFor(() => expect(resolveClose).toHaveBeenCalledWith('close-window'))
    expect(closeTerminal).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('shows a single modal even with running terminals, never a second confirmation', async () => {
    await openDialog(running)
    fireEvent.click(screen.getByRole('radio', { name: 'Close this window' })); fireEvent.click(screen.getByRole('button', { name: 'Close this window' }))
    expect(screen.queryByText(/Manter em background/)).toBeNull()
    await waitFor(() => expect(resolveClose).toHaveBeenCalledTimes(1))
  })

  it('terminates every reported terminal before closing only when the box in the same modal is ticked', async () => {
    await openDialog(running)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('radio', { name: 'Close this window' })); fireEvent.click(screen.getByRole('button', { name: 'Close this window' }))
    await waitFor(() => expect(closeTerminal).toHaveBeenCalledWith('ses-alpha', 'pty_alpha'))
    await waitFor(() => expect(resolveClose).toHaveBeenCalledWith('close-window'))
  })

  it('never terminates terminals when continuing in the background', async () => {
    await openDialog(running)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Keep running in background' }))
    await waitFor(() => expect(resolveClose).toHaveBeenCalledWith('background'))
    expect(closeTerminal).not.toHaveBeenCalled()
  })

  it('reports that it is on screen so the native fallback prompt stands down', async () => {
    await openDialog()
    await waitFor(() => expect(acknowledgeClose).toHaveBeenCalledTimes(1))
    // The decision stays open afterwards: acknowledging is not answering.
    expect(resolveClose).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  it('maps Escape to cancel instead of closing outside the authoritative path', async () => {
    await openDialog()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(resolveClose).toHaveBeenCalledWith('cancel'))
  })
})
