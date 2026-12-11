import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { setLocalePreference } from './locale'
import { ProjectTodoEmptyState } from '../../../components/project/tasks/presentation/ProjectTodoEmptyState'
import { TaskDetailSurface } from '../../../components/project/tasks/inspection'
import { SettingsPage } from '../../../components/project/settings/presentation/SettingsPage'
import { AttentionPopover } from '../../../components/attention/center/AttentionPopover'
import { DockerCondition } from '../../../components/docker/services/presentation/DockerCondition'
it('translates tool states and keeps the empty task surface concise and actionable', () => {
  setLocalePreference('en')
  const add = vi.fn()
  render(<><ProjectTodoEmptyState filter="open" onAdd={add}/><DockerCondition state="running"/></>)
  expect(screen.getByText('No tasks')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
  expect(add).toHaveBeenCalledOnce()
  expect(screen.getByText('Active')).toBeTruthy()
  expect(document.querySelector('[data-empty-state] p')).toBeNull()
})
it('keeps settings introductions accessible on the heading and decision warnings visible', () => {
  render(<SettingsPage title="Appearance" description="Choose a theme"><p role="note">Deleting data is permanent.</p></SettingsPage>)
  expect(screen.getByRole('heading', { name: 'Appearance' }).getAttribute('title')).toBe('Choose a theme')
  // WORKBENCH_DESIGN: introductory help belongs on the heading, not a repeated paragraph.
  expect(screen.getByRole('heading', { name: 'Appearance' }).getAttribute('aria-description')).toBe('Choose a theme')
  expect(screen.queryByText('Choose a theme')).toBeNull()
  expect(screen.getByRole('note').textContent).toBe('Deleting data is permanent.')
})
it('translates notification controls without changing user-authored titles or evidence', () => {
  setLocalePreference('en')
  const action = vi.fn(async () => {})
  render(<AttentionPopover items={[{ id: '1', chatId: 'chat', chatTitle: 'Plano', title: 'Guardar alterações?', detail: 'A mensagem original deve ficar intacta.', tone: 'warning', action: 'approve-execution' }]} activeChatId="chat" busy={false} onOpen={vi.fn(async () => {})} onAction={action} onOpenAll={vi.fn()} onClose={vi.fn()}/>)
  expect(screen.getByRole('dialog', { name: 'Active notifications' })).toBeTruthy()
  expect(screen.getByText('Guardar alterações?')).toBeTruthy()
  expect(screen.getByText('A mensagem original deve ficar intacta.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Approve and run' }))
  expect(action).toHaveBeenCalledOnce()
  expect(screen.queryByText('Items that need attention.')).toBeNull()
})

it('translates the task detail controls and preserves the task title', () => {
  setLocalePreference('en')
  const close = vi.fn()
  render(<TaskDetailSurface title="Rever o projeto" description="" state="Na fila" attention={false} request="req123" onClose={close}><p>Notas da tarefa</p></TaskDetailSurface>)
  expect(screen.getByRole('complementary', { name: 'Task details' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Rever o projeto' })).toBeTruthy()
  expect(screen.getByText('Notas da tarefa')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Close task details' }))
  expect(close).toHaveBeenCalledOnce()
})
