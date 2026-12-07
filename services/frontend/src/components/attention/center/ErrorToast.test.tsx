import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveUIPreferences } from '../../../lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../lib/workspace/localization'
import { ErrorToast } from './ErrorToast'

describe('ErrorToast', () => {
  beforeEach(() => {
    localStorage.clear()
    setLocalePreference('pt')
    vi.stubEnv('VITE_WHARNEX_DEVELOPMENT_MODE', 'false')
    saveUIPreferences({ uiFont: 'elegant', monoFont: 'jetbrains', scale: 1, theme: 'system', errorPopups: true })
  })

  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

  it('shows a compact non-blocking summary and links to the chat instead of rendering the long error', () => {
    const onShowInChat = vi.fn()
    const onDismiss = vi.fn()
    render(<ErrorToast open onDismiss={onDismiss} onShowInChat={onShowInChat} />)
    expect(screen.getByText('Ocorreu um erro')).toBeTruthy()
    expect(screen.getByText('Os detalhes foram adicionados ao chat.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ver erro no chat' }))
    expect(onShowInChat).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso de erro' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('respects the preference that disables error popups', () => {
    saveUIPreferences({ uiFont: 'elegant', monoFont: 'jetbrains', scale: 1, theme: 'system', errorPopups: false })
    const { container } = render(<ErrorToast open onDismiss={() => {}} />)
    expect(container.firstChild).toBeNull()
  })

  it('shows the actionable backend error when one is available', () => {
    const { container } = render(<ErrorToast open message="another request is already pending" onDismiss={() => {}} />)
    expect(container.textContent).toContain('another request is already pending')
  })
})

it('copies a bounded, redacted error only when development mode is enabled', async () => {
  vi.stubEnv('VITE_WHARNEX_DEVELOPMENT_MODE', 'true')
  const writeText = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('wharnessDesktop', { clipboard: { writeText } })
  render(<ErrorToast open message={'Request rejected\nOPENAI_API_KEY="test secret"\nRetry after signing in.'} onDismiss={() => {}}/>)
  expect(screen.queryByText(/test secret/)).toBeNull()
  expect(writeText).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Copiar erro' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('Request rejected\nOPENAI_API_KEY=[OCULTO]\nRetry after signing in.'))
  expect(await screen.findByText('Erro copiado')).toBeTruthy()
})

it('keeps production free of diagnostic actions, and reports clipboard errors in development', async () => {
  vi.stubEnv('VITE_WHARNEX_DEVELOPMENT_MODE', 'false')
  const renderToast = () => <ErrorToast open message="Could not open the system file manager" onDismiss={() => {}}/>
  const view = render(renderToast())
  expect(screen.queryByRole('button', { name: 'Copiar erro' })).toBeNull()

  vi.stubEnv('VITE_WHARNEX_DEVELOPMENT_MODE', 'true')
  vi.stubGlobal('wharnessDesktop', { clipboard: { writeText: vi.fn().mockResolvedValue({ ok: false }) } })
  view.rerender(renderToast())
  fireEvent.click(screen.getByRole('button', { name: 'Copiar erro' }))
  expect(await screen.findByText('Não foi possível copiar o erro.')).toBeTruthy()
})
