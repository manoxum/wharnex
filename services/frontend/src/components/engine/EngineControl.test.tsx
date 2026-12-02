import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EngineControl } from './EngineControl'

afterEach(() => { cleanup(); localStorage.clear(); delete window.wharnessDesktop })

function exposeCodexModels(models: Array<{ id: string; label: string; isDefault?: boolean; supportedReasoningEfforts?: string[] }>) {
  window.wharnessDesktop = { cliUsage: { codexModels: async () => models } } as never
}

describe('EngineControl', () => {
  it('renders a visible icon for every model and medium-effort option', () => {
    render(<EngineControl engine="codex" onEngine={vi.fn()} onCliModel={vi.fn()} onCliEffort={vi.fn()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Modelo da CLI' }))
    expect(screen.getAllByRole('option').every((option) => option.querySelector(':scope > span:first-child svg'))).toBe(true)
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Esforço da CLI' }))
    expect(screen.getAllByRole('option').every((option) => option.querySelector(':scope > span:first-child svg'))).toBe(true)
  })
  it('offers the four engines as an icon menu and reports the selected one', () => {
    const onEngine = vi.fn()
    render(<EngineControl engine="whx" onEngine={onEngine}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Engine do chat' }))
    const options = screen.getAllByRole('option')
    expect(options.map((option) => option.getAttribute('data-engine-option'))).toEqual(['whx', 'manual', 'codex', 'claude'])
    expect(options.every((option) => option.querySelector(':scope > span:first-child svg'))).toBe(true)
    expect(screen.getByRole('option', { name: /Codex/ }).querySelector('[data-brand="codex"]')).toBeTruthy()
    expect(screen.getByRole('option', { name: /Claude Code/ }).querySelector('[data-brand="claude"]')).toBeTruthy()
    fireEvent.click(screen.getByRole('option', { name: /Claude Code/ }))
    expect(onEngine).toHaveBeenCalledWith('claude', undefined)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.queryByLabelText('Permissões da CLI')).toBeNull()
  })

  it('shows permission and account choices only for CLI engines', () => {
    const onCliPermission = vi.fn()
    render(<EngineControl engine="claude" onEngine={vi.fn()} onCliPermission={onCliPermission} onCliAccount={vi.fn()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Permissões da CLI' }))
    fireEvent.click(screen.getByRole('option', { name: /Pedir aprovação/ }))
    expect(onCliPermission).toHaveBeenCalledWith('ask')
    expect(screen.queryByLabelText('Conta da CLI')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Conta e atualização da CLI' }))
    expect(screen.getByLabelText('Conta da CLI')).toBeTruthy()
  })

  it('adds an account through an inline field instead of a native dialog', async () => {
    const onCliAccount = vi.fn()
    const prompt = vi.spyOn(window, 'prompt')
    render(<EngineControl engine="codex" onEngine={vi.fn()} onCliAccount={onCliAccount}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Conta e atualização da CLI' }))
    fireEvent.click(screen.getByRole('button', { name: 'Conta da CLI' }))
    fireEvent.click(screen.getByRole('option', { name: /Adicionar conta/ }))
    fireEvent.change(screen.getByLabelText('Nome da nova conta'), { target: { value: 'Trabalho' } })
    fireEvent.click(screen.getByText('Adicionar'))
    expect(prompt).not.toHaveBeenCalled()
    await waitFor(() => expect(onCliAccount).toHaveBeenCalledWith(expect.stringMatching(/^account-/)))
  })

  it('offers Max for a Codex model that advertises it and applies the choice', async () => {
    exposeCodexModels([{ id: 'gpt-5.6-luna', label: 'GPT-5.6-Luna', isDefault: true, supportedReasoningEfforts: ['low', 'medium', 'high', 'max'] }])
    const onCliEffort = vi.fn()
    render(<EngineControl engine="codex" cliModel="gpt-5.6-luna" onEngine={vi.fn()} onCliEffort={onCliEffort}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Esforço da CLI' }))
    fireEvent.click(await screen.findByRole('option', { name: /^Máximo/ }))
    expect(onCliEffort).toHaveBeenCalledWith('max')
  })

  it('clears a model effort when choosing a Codex model that does not support it', async () => {
    exposeCodexModels([
      { id: 'gpt-5.6-luna', label: 'GPT-5.6-Luna', supportedReasoningEfforts: ['low', 'max'] },
      { id: 'gpt-5-codex', label: 'GPT-5 Codex', supportedReasoningEfforts: ['low', 'xhigh'] },
    ])
    const onCliModel = vi.fn()
    render(<EngineControl engine="codex" cliModel="gpt-5.6-luna" cliEffort="max" onEngine={vi.fn()} onCliModel={onCliModel}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Modelo da CLI' }))
    fireEvent.click(await screen.findByRole('option', { name: 'GPT-5 Codex' }))
    expect(onCliModel).toHaveBeenCalledWith('gpt-5-codex', '')
  })

  it('clears a previously saved effort when the active Codex model does not advertise it', async () => {
    exposeCodexModels([{ id: 'gpt-5-codex', label: 'GPT-5 Codex', supportedReasoningEfforts: ['low', 'xhigh'] }])
    const onCliEffort = vi.fn()
    render(<EngineControl engine="codex" cliModel="gpt-5-codex" cliEffort="max" onEngine={vi.fn()} onCliEffort={onCliEffort}/>)
    await waitFor(() => expect(onCliEffort).toHaveBeenCalledWith(''))
  })

  it('renders the menu outside the scrolling toolbar so it cannot be clipped', () => {
    const { container } = render(<div style={{ overflowX: 'auto' }}><EngineControl engine="whx" onEngine={vi.fn()}/></div>)
    fireEvent.click(screen.getByRole('button', { name: 'Engine do chat' }))
    const menu = screen.getByRole('listbox')
    expect(container.contains(menu)).toBe(false)
    expect(menu.style.position).toBe('fixed')
  })

  it('asks whether to carry the context only when the chat has history', () => {
    const onEngine = vi.fn()
    const { unmount } = render(<EngineControl engine="whx" onEngine={onEngine} hasContext/>)
    fireEvent.click(screen.getByRole('button', { name: 'Engine do chat' }))
    fireEvent.click(screen.getByRole('option', { name: /Codex/ }))
    expect(onEngine).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Transferir contexto', { selector: 'strong' }))
    expect(onEngine).toHaveBeenCalledWith('codex', { transfer: true })
    unmount()
    onEngine.mockClear()
    render(<EngineControl engine="whx" onEngine={onEngine} hasContext/>)
    fireEvent.click(screen.getByRole('button', { name: 'Engine do chat' }))
    fireEvent.click(screen.getByRole('option', { name: /Claude Code/ }))
    fireEvent.click(screen.getByText('Só mudar'))
    expect(onEngine).toHaveBeenCalledWith('claude', undefined)
  })
})
