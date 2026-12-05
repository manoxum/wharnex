import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { setLocalePreference } from './locale'
import { PanelHeader } from '../../../components/presentation/workbench'
import { WorkbenchTabs } from '../../../components/presentation/tabs'
import { TaskRequestCopy } from '../../../components/project/tasks/inspection/TaskRequestCopy'

it('localizes Studio navigation and tool chrome without translating a user-owned name', () => {
  setLocalePreference('en')
  render(<><PanelHeader title="Chat assistente"/><PanelHeader title="Configurações" translateTitle={false}/><WorkbenchTabs label="Database Studio" value="connection" onChange={vi.fn()} items={[{ id: 'connection', label: 'Conexão', icon: 'database' }]}/></>)
  expect(screen.getByRole('heading', { name: 'Assistant chat' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Configurações' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'Connection' })).toBeTruthy()
})

it('keeps the original request body in its language when the interface is English', () => {
  setLocalePreference('en')
  const text = 'Solicitação em português, escrita pelo utilizador.'
  render(<TaskRequestCopy description={text}/>)
  expect(screen.getByRole('heading', { name: 'Request' })).toBeTruthy()
  expect(screen.getByText(text)).toBeTruthy()
})
