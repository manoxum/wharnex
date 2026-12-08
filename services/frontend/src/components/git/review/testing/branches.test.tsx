import { session, openTab, confirmGitReview } from './fixtures'
import { registerGitScenario } from './registerGitScenario'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { GitDrawer } from '../GitDrawer'
describe('Git branches', () => {
  registerGitScenario()
  it('creates and safely removes local branches from the branch directory', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')

    fireEvent.change(screen.getByRole('textbox', { name: 'Nome da nova branch' }), { target: { value: 'feature/new' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar branch' }))
    await waitFor(() => expect(api.gitCreateBranch).toHaveBeenCalledWith('ses_1', 'feature/new', 'main', ''))

    fireEvent.click(screen.getByRole('button', { name: 'Remover branch feature' }))
    await waitFor(() => expect(api.gitDeleteBranch).toHaveBeenCalledWith('ses_1', 'feature', ''))
  })

  it('fetches, pulls and switches branches from version control', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')

    fireEvent.click(screen.getByRole('button', { name: /Fetch/ }))
    await waitFor(() => expect((screen.getByRole('button', { name: /Pull/ }) as HTMLButtonElement).disabled).toBe(false))
    expect(api.gitFetch).toHaveBeenCalledWith('ses_1', 'origin', '')

    fireEvent.click(screen.getByRole('button', { name: /Pull/ }))
    await confirmGitReview()
    const featureRow = screen.getByText('feature', { selector: '.git-branch-name' }).closest('li')
    if (!featureRow) throw new Error('feature row missing')
    const featureSwitch = within(featureRow).getByRole('button', { name: 'Alternar para feature' })
    expect(featureSwitch.textContent).toBe('')
    expect(within(featureRow).getByRole('button', { name: 'Remover branch feature' }).textContent).toBe('')
    await waitFor(() => expect((featureSwitch as HTMLButtonElement).disabled).toBe(false))
    expect(api.gitPull).toHaveBeenCalledWith('ses_1', 'origin', 'main', '')

    fireEvent.click(featureSwitch)
    await waitFor(() => expect(api.gitSwitch).toHaveBeenCalledWith('ses_1', 'feature', ''))
  })

  it('copies branch names and remote URLs from version control', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')

    openTab('Branches')
    // The current branch is also copyable from the header, so more than one control carries this name.
    fireEvent.click(screen.getAllByRole('button', { name: 'Copiar nome da branch main' })[0])
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('main'))
    const featureRow = screen.getByText('feature', { selector: '.git-branch-name' }).closest('li')
    if (!featureRow) throw new Error('feature row missing')
    fireEvent.click(within(featureRow).getByRole('button', { name: 'Copiar nome da branch feature' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('feature'))

    openTab('Definições')
    fireEvent.click(screen.getByRole('button', { name: 'Copiar URL de origin' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://github.com/org/repo.git'))
  })

  it('merges the chosen branch', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')
    fireEvent.click(screen.getByRole('tab', { name: 'Merge local' }))
    const select = screen.getByRole('combobox', { name: 'Branch a fazer merge' })
    await waitFor(() => expect(Array.from((select as HTMLSelectElement).options).some((option) => option.value === 'feature')).toBe(true))
    fireEvent.change(select, { target: { value: 'feature' } })
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }))
    await confirmGitReview()
    await waitFor(() => expect(api.gitMerge).toHaveBeenCalledWith('ses_1', 'feature', ''))
  })


  it('shows branch divergence and local/remote counterpart flags and can switch from a remote row', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')
    expect(screen.getAllByTitle('1 commit(s) para enviar').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Existe remotamente como origin/main')).toBeTruthy()
    expect(screen.getByLabelText('Existe localmente como main')).toBeTruthy()
    const remoteRow = screen.getByText('origin/feature', { selector: '.git-branch-name' }).closest('li')
    const switchButton = remoteRow?.querySelector<HTMLButtonElement>('.git-branch-switch')
    if (!switchButton) throw new Error('remote switch missing')
    fireEvent.click(switchButton)
    await waitFor(() => expect(api.gitSwitch).toHaveBeenCalledWith('ses_1', 'origin/feature', ''))
  })

  it('merges selected remote branches into a remote target without changing the local checkout', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')
    fireEvent.click(screen.getByRole('tab', { name: 'Merge remoto' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Branch remota de destino' }), { target: { value: 'origin/main' } })
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Integrar origin/feature' }))
    fireEvent.click(screen.getByRole('button', { name: /Merge remoto \(1\)/ }))
    await confirmGitReview()
    await waitFor(() => expect(api.gitRemoteMerge).toHaveBeenCalledWith('ses_1', 'origin/main', ['origin/feature'], ''))
  })

})
