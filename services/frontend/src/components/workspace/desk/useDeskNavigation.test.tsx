import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { WorkspaceMode } from '../../../types'
import type { Drawer } from '../../../lib/workspace/layout/workspaceDrawer'
import { useDeskNavigation } from './useDeskNavigation'

function Harness() {
  const [mode, onMode] = useState<WorkspaceMode>('agent')
  const [left, onLeft] = useState<Drawer>('tasks')
  const [right, onRight] = useState<Drawer>('')
  const navigation = useDeskNavigation({ mode, left, right, onMode, onLeft, onRight, onRevealTools: vi.fn() })
  return <>
    <output data-testid="selection">{JSON.stringify({ mode, left, right, taskCanvas: navigation.taskCanvas })}</output>
    <button onClick={() => navigation.showWorkbenchTool('tasks', 'left', true)}>Tasks</button>
    <button onClick={() => navigation.showWorkbenchTool('git', 'left', true)}>Git</button>
    <button onClick={() => navigation.showWorkbenchMode('agent')}>Agent</button>
    <button onClick={() => navigation.showWorkbenchTool('cli-accounts', 'left')}>Accounts</button>
    <button onClick={() => navigation.railNavigation.onWorkspaceMode('agent')}>Assistant destination</button>
    <button onClick={() => { navigation.leaveTaskCanvas(); onMode('agent') }}>View chat</button>
    <button onClick={() => onLeft('')}>Close panel</button>
  </>
}
const selection = () => JSON.parse(screen.getByTestId('selection').textContent || '{}')

it('opens the chat alone and gives explicit Tasks navigation its own canvas', () => {
  render(<Harness/>)
  expect(selection()).toEqual({ mode: 'agent', left: '', right: '', taskCanvas: false })
  fireEvent.click(screen.getByText('Tasks'))
  expect(selection()).toEqual({ mode: 'agent', left: 'tasks', right: '', taskCanvas: true })
  fireEvent.click(screen.getByText('Agent'))
  expect(selection()).toEqual({ mode: 'agent', left: '', right: '', taskCanvas: false })
  fireEvent.click(screen.getByText('Tasks'))
  fireEvent.click(screen.getByText('Tasks'))
  expect(selection()).toEqual({ mode: 'agent', left: '', right: '', taskCanvas: false })
})

it('returns from the catalogue to a chat or another destination without stale coverage', () => {
  render(<Harness/>)
  fireEvent.click(screen.getByText('Tasks'))
  fireEvent.click(screen.getByText('View chat'))
  expect(selection().taskCanvas).toBe(false)
  fireEvent.click(screen.getByText('Tasks'))
  fireEvent.click(screen.getByText('Git'))
  expect(selection()).toEqual({ mode: 'editor', left: 'git', right: '', taskCanvas: false })
  fireEvent.click(screen.getByText('Tasks'))
  expect(selection()).toEqual({ mode: 'agent', left: 'tasks', right: '', taskCanvas: true })
  fireEvent.click(screen.getByText('Close panel'))
  expect(selection().taskCanvas).toBe(false)
})

it('returns explicit Assistant navigation without supporting side panels', () => {
  render(<Harness/>)
  fireEvent.click(screen.getByText('Accounts'))
  expect(selection().left).toBe('cli-accounts')
  fireEvent.click(screen.getByText('Assistant destination'))
  expect(selection()).toEqual({ mode: 'agent', left: '', right: '', taskCanvas: false })
})
