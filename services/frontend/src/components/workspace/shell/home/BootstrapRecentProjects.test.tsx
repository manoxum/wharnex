import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { BootstrapRecentProjects } from './BootstrapRecentProjects'
import { setLocalePreference } from '../../../../lib/workspace/localization'
const project = (name: string, parent = '/home/demo/Projects') => ({ name, path: `${parent}/${name}`, shortPath: `${parent}/${name}`, logo: '' })
function props() { return { projects: Array.from({ length: 120 }, (_, index) => project(`project-${index + 1}`)), busy: false, desktop: true, onOpen: vi.fn(), onForget: vi.fn(), onLogo: vi.fn(), onAskLogo: vi.fn(), onDelete: vi.fn() } }
beforeEach(() => { localStorage.clear(); setLocalePreference('en') })
it('keeps a large inventory searchable by name or full path without dropping projects', () => {
  const input = props(); render(<BootstrapRecentProjects {...input}/>)
  expect(screen.getAllByRole('listitem')).toHaveLength(120)
  expect(screen.getByRole('region', { name: 'Recent project list' }).tabIndex).toBe(0)
  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a recent project' }), { target: { value: '  PROJECT-120  ' } })
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(screen.getByRole('status').textContent).toBe('1 / 120')
  fireEvent.click(within(screen.getByRole('listitem')).getAllByRole('button')[0])
  expect(input.onOpen).toHaveBeenCalledWith('/home/demo/Projects/project-120')
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '/HOME/DEMO/PROJECTS/' } })
  expect(screen.getAllByRole('listitem')).toHaveLength(120)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'missing folder' } })
  expect(screen.getByText('No matching projects')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(120)
})
it('sorts only the view and keeps identical names addressable by their actual paths', () => {
  const input = { ...props(), projects: [project('Zulu'), project('Alpha', '/work/second'), project('Alpha', '/work/first')] }
  render(<BootstrapRecentProjects {...input}/>)
  const paths = () => screen.getAllByRole('listitem').map(item => within(item).getAllByRole('button')[0].title)
  expect(paths()).toEqual(input.projects.map(item => item.path))
  fireEvent.change(screen.getByRole('combobox', { name: 'Project order' }), { target: { value: 'name' } })
  expect(paths()).toEqual(['/work/first/Alpha', '/work/second/Alpha', '/home/demo/Projects/Zulu'])
  fireEvent.click(within(screen.getAllByRole('listitem')[1]).getAllByRole('button')[0])
  expect(input.onOpen).toHaveBeenCalledWith('/work/second/Alpha')
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'recent' } })
  expect(paths()).toEqual(input.projects.map(item => item.path))
})
it.each([
  ['Change logo', 'onLogo'], ['Generate logo options', 'onAskLogo'],
  ['Remove from recents', 'onForget'], ['Move to trash', 'onDelete'],
] as const)('retains the %s action for each project', (label, callback) => {
  const input = { ...props(), projects: [project('demo')] }; render(<BootstrapRecentProjects {...input}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Actions for demo' }))
  fireEvent.click(screen.getByRole('button', { name: label }))
  expect(input[callback]).toHaveBeenCalledWith('/home/demo/Projects/demo')
})
it('keeps desktop-only actions unavailable in a browser and blocks opening while busy', () => {
  const input = { ...props(), projects: [project('demo')], desktop: false, busy: true }; render(<BootstrapRecentProjects {...input}/>)
  const open = within(screen.getByRole('listitem')).getAllByRole('button')[0] as HTMLButtonElement
  expect(open.disabled).toBe(true); fireEvent.click(open); expect(input.onOpen).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Actions for demo' }))
  expect((screen.getByRole('button', { name: 'Move to trash' }) as HTMLButtonElement).disabled).toBe(true)
})
