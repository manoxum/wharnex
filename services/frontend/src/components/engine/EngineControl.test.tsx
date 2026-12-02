import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EngineControl } from './EngineControl'

afterEach(() => { cleanup(); localStorage.clear() })

describe('EngineControl', () => {
  it('offers the four engines as an icon menu and reports the selected one', () => {
    const onEngine = vi.fn()
    render(<EngineControl engine="whx" onEngine={onEngine}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Engine do chat' }))
    const options = screen.getAllByRole('option')
    expect(options.map((option) => option.getAttribute('data-engine-option'))).toEqual(['whx', 'manual', 'codex', 'claude'])
    expect(options.every((option) => option.querySelector('svg'))).toBe(true)
    fireEvent.click(screen.getByRole('option', { name: /Claude Code/ }))
    expect(onEngine).toHaveBeenCalledWith('claude', undefined)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.queryByLabelText('Permissões da CLI')).toBeNull()
  })

  it('shows permission and account choices only for CLI engines', () => {
    const onCliPermission = vi.fn()
    render(<EngineControl engine="claude" onEngine={vi.fn()} onCliPermission={onCliPermission} onCliAccount={vi.fn()}/>)
    fireEvent.change(screen.getByLabelText('Permissões da CLI'), { target: { value: 'ask' } })
    expect(onCliPermission).toHaveBeenCalledWith('ask')
    expect(screen.queryByLabelText('Conta da CLI')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Conta e atualização da CLI' }))
    expect(screen.getByLabelText('Conta da CLI')).toBeTruthy()
  })

  it('adds an account through an inline field instead of a native dialog', () => {
    const onCliAccount = vi.fn()
    const prompt = vi.spyOn(window, 'prompt')
    render(<EngineControl engine="codex" onEngine={vi.fn()} onCliAccount={onCliAccount}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Conta e atualização da CLI' }))
    fireEvent.change(screen.getByLabelText('Conta da CLI'), { target: { value: '__add__' } })
    fireEvent.change(screen.getByLabelText('Nome da nova conta'), { target: { value: 'Trabalho' } })
    fireEvent.click(screen.getByText('Adicionar'))
    expect(prompt).not.toHaveBeenCalled()
    expect(onCliAccount).toHaveBeenCalledWith(expect.stringMatching(/^account-/))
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
