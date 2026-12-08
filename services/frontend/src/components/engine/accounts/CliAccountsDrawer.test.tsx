import { registerPortugueseAccountFixture } from './testing/accountLocaleFixture'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CliAccountsDrawer } from './CliAccountsDrawer'
import { displayPercent, planLabel } from '../../../lib/engine'

const usage = (engine: string, accountId: string, extra = {}) => ({ engine, accountId, loggedIn: true, days: [{ date: '2026-12-01', tokens: 1500 }], today: 1500, last7d: 4200, last30d: 12_000, scannedFiles: 3, truncated: false, ...extra })
const read = vi.fn()
const accounts = vi.fn(async () => [] as string[])
const logout = vi.fn(async () => ({ ok: true }))
const terminalProps: Array<{ runRequest?: { command: string } }> = []
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: (props: { runRequest?: { command: string } }) => { terminalProps.push(props); return <div data-testid="login-terminal"/> } }))
const session = { id: 'session', project_path: '/project' } as never

beforeEach(() => {
  localStorage.clear(); read.mockReset(); terminalProps.length = 0; accounts.mockReset(); accounts.mockResolvedValue([]); logout.mockReset(); logout.mockResolvedValue({ ok: true })
  read.mockImplementation(async (engine: string, accountId: string) => engine === 'codex'
    ? usage(engine, accountId, { limits: { primary: { usedPercent: 12.4, windowMinutes: 300, resetsAt: null }, secondary: { usedPercent: 97, windowMinutes: 10080, resetsAt: null } } })
    : usage(engine, accountId, { last5h: 800 }))
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { read, accounts, logout } } })
})
afterEach(() => { cleanup(); Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: undefined }) })

describe('CliAccountsDrawer', () => {
  it('shows consumption and the Codex rate-limit windows for each account', async () => {
    render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    await waitFor(() => expect(screen.getByText('4.2 k')).toBeTruthy())
    expect(screen.getByRole('meter', { name: 'Semanal' }).getAttribute('aria-valuenow')).toBe('3')
    expect(screen.getByRole('meter', { name: '5 horas' }).getAttribute('aria-valuenow')).toBe('88')
    expect(read).toHaveBeenCalledWith('codex', 'default')
  })

  it('switches to Claude Code, shows guidance when its native quota has not been collected', async () => {
    render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(screen.getByRole('tab', { name: /Claude Code/ }))
    await waitFor(() => expect(read).toHaveBeenCalledWith('claude', 'default'))
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    await waitFor(() => expect(screen.getByText(/A CLI precisa de carregar o coletor de cotas/)).toBeTruthy())
    expect(screen.queryByRole('meter')).toBeNull()
  })

  it('adds an account through a popup and reads its usage', async () => {
    render(<CliAccountsDrawer activeEngine="claude"/>)
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' })); fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Trabalho' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(() => expect(screen.getAllByText('Trabalho').length).toBeGreaterThan(0))
    await waitFor(() => expect(read.mock.calls.some(([, id]) => String(id).startsWith('account-'))).toBe(true))
  })

  it('lets the active chat switch to a listed account and can forget a named one', async () => {
    const onUse = vi.fn()
    render(<CliAccountsDrawer activeEngine="codex" activeAccountId="default" onUseAccount={onUse}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' })); fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Extra' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    const row = await screen.findByRole('button', { name: 'Extra: detalhes' })
    expect(row).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Extra: detalhes' }))
    const item = document.querySelector('[data-account]:has(button[title])') as HTMLElement
    fireEvent.click(item.querySelector('button[title^="A CLI deste chat passa a usar esta conta no"]') as HTMLButtonElement)
    expect(onUse).toHaveBeenCalledWith(expect.stringMatching(/^account-/))
    fireEvent.click(screen.getByRole('button', { name: 'Gerir sessão' })); fireEvent.click(screen.getByRole('button', { name: 'Remover' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar remoção' }))
    await waitFor(() => expect(screen.queryByText('Extra')).toBeNull())
  })

  it('explains that consumption needs the Desktop and still lists accounts when it is missing', async () => {
    Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: undefined })
    await act(async () => { render(<CliAccountsDrawer activeEngine="codex"/>) })
    expect(screen.getByRole('status').textContent).toContain('requer o Wharnex Desktop')
    expect(screen.getByRole('button', { name: 'Predefinida: detalhes' })).toBeTruthy()
  })
})

describe('account login and discovery', () => {
  it('opens the provider login in an embedded terminal as soon as an account is added', async () => {
    render(<CliAccountsDrawer session={session} activeEngine="claude"/>)
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' })); fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Pessoal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByTestId('login-terminal')).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Login Pessoal' })).toBeTruthy()
    expect(terminalProps.at(-1)?.runRequest?.command).toMatch(/CLAUDE_CONFIG_DIR=.*claude auth login$/)
  })

  it('offers "Entrar" for an account without a session and starts its login on demand', async () => {
    read.mockImplementation(async (engine: string, accountId: string) => usage(engine, accountId, { loggedIn: false }))
    render(<CliAccountsDrawer session={session} activeEngine="codex"/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Entrar' }))
    expect(terminalProps.at(-1)?.runRequest?.command).toBe('mkdir -p "$HOME/.wharnex/codex" && codex login')
  })

  it('lists accounts that already exist on disk even when they were never labelled here', async () => {
    accounts.mockResolvedValue(['account-123e4567-e89b-12d3-a456-426614174000'])
    render(<CliAccountsDrawer activeEngine="codex"/>)
    expect(await screen.findByRole('button', { name: 'Conta 123e4567: detalhes' })).toBeTruthy()
  })
})

describe('compact account list', () => {
  it('keeps each account to one row and opens the details on demand', async () => {
    render(<CliAccountsDrawer activeEngine="codex" activeAccountId="default" onUseAccount={vi.fn()}/>)
    const toggle = await screen.findByRole('button', { name: 'Predefinida: detalhes' })
    expect(toggle.getAttribute('aria-expanded')).toBeNull()
    expect(screen.queryByRole('meter')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reentrar' })).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Todas as contas' })).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Gerir sessão' })); expect(screen.getByRole('button', { name: 'Reentrar' })).toBeTruthy()
  })

  it('offers a one-click "Usar" for another signed-in account', async () => {
    const onUse = vi.fn()
    render(<CliAccountsDrawer activeEngine="codex" activeAccountId="account-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" onUseAccount={onUse}/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Usar' }))
    expect(onUse).toHaveBeenCalledWith('default')
  })
})

describe('signing out and removing', () => {
  const open = async (name: string) => fireEvent.click(await screen.findByRole('button', { name: `${name}: detalhes` }))

  it('signs an account out only after an inline confirmation, then refreshes its state', async () => {
    render(<CliAccountsDrawer activeEngine="codex"/>)
    await open('Predefinida')
    fireEvent.click(screen.getByRole('button', { name: 'Gerir sessão' })); fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }))
    expect(logout).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar saída' }))
    await waitFor(() => expect(logout).toHaveBeenCalledWith('codex', 'default'))
  })

  it('removing a signed-in account signs it out first and then forgets it', async () => {
    render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' })); fireEvent.change(screen.getByPlaceholderText('Nome da conta'), { target: { value: 'Extra' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    await open('Extra')
    fireEvent.click(screen.getByRole('button', { name: 'Gerir sessão' })); fireEvent.click(screen.getByRole('button', { name: 'Remover' }))
    expect(logout).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }))
    await waitFor(() => expect(logout).toHaveBeenCalledWith('codex', expect.stringMatching(/^account-/)))
    await waitFor(() => expect(screen.queryByText('Extra')).toBeNull())
  })

  it('keeps the account and reports the problem when the CLI refuses to sign out', async () => {
    logout.mockResolvedValue({ ok: false, reason: 'failed' } as never)
    render(<CliAccountsDrawer activeEngine="codex"/>)
    await open('Predefinida')
    fireEvent.click(screen.getByRole('button', { name: 'Gerir sessão' })); fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar saída' }))
    expect((await screen.findByRole('alert')).textContent).toContain('recusou terminar a sessão')
    expect(screen.getByRole('button', { name: 'Predefinida: detalhes' })).toBeTruthy()
  })
})

describe('usage view', () => {
  it('counts down from 100% by default and lets each user switch to what has been used', async () => {
    render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    expect((await screen.findByRole('meter', { name: 'Semanal' })).getAttribute('aria-valuetext')).toBe('3% restante')
    fireEvent.click(screen.getByRole('button', { name: 'Usado' }))
    expect(screen.getByRole('meter', { name: 'Semanal' }).getAttribute('aria-valuetext')).toBe('97% usado')
    expect(screen.getByRole('button', { name: 'Usado' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('remembers the choice, and the row shows the same view', async () => {
    const first = render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    expect((await screen.findAllByTitle(/Janela semanal · restante/))[0].textContent).toBe('3%')
    fireEvent.click(screen.getByRole('button', { name: 'Usado' }))
    expect((await screen.findAllByTitle(/Janela semanal · usado/))[0].textContent).toBe('97%')
    first.unmount()
    render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    expect(screen.getByRole('button', { name: 'Usado' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('account plan', () => {
  it('shows the subscription plan of each account in its row', async () => {
    read.mockImplementation(async (engine: string, accountId: string) => usage(engine, accountId, { plan: engine === 'codex' ? { id: 'plus' } : { id: 'max', tier: '5x' } }))
    render(<CliAccountsDrawer activeEngine="codex"/>)
    await waitFor(() => expect(document.querySelector('[data-plan]')?.textContent).toBe('Plus'))
    fireEvent.click(screen.getByRole('tab', { name: /Claude Code/ }))
    await waitFor(() => expect(document.querySelector('[data-plan]')?.textContent).toBe('Max 5x'))
  })
  it('says so when the plan cannot be detected yet', async () => {
    render(<CliAccountsDrawer activeEngine="codex"/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Predefinida: detalhes' }))
    expect(await screen.findByText('não detetado')).toBeTruthy()
  })
  it('turns used into remaining and clamps out-of-range values', () => { expect([displayPercent(97, 'remaining'), displayPercent(97, 'used'), displayPercent(120, 'remaining'), displayPercent(-5, 'used')]).toEqual([3, 97, 0, 0]) })
  it('formats plan names', () => { expect([planLabel({ id: 'plus' }), planLabel({ id: 'max', tier: '20x' }), planLabel({ id: 'team_plus' }), planLabel(undefined)]).toEqual(['Plus', 'Max 20x', 'Team plus', '']) })
})

registerPortugueseAccountFixture()
