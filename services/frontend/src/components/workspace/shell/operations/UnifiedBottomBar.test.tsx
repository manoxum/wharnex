import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { WorkbenchStatusBar } from '../WorkbenchStatusBar'
import { OperationalWorkbench } from './OperationalWorkbench'
import { setLocalePreference } from '../../../../lib/workspace/localization'
import type { Session } from '../../../../types'

vi.mock('../../bundles', () => ({ BundleConsumption: () => null }))
beforeEach(() => localStorage.clear())

it.each([
  { locale: 'pt', status: 'Estado do workspace', toggleTerminal: 'Alternar terminal', toggleLeft: 'Alternar painel esquerdo', protectedMode: 'Protegido' },
  { locale: 'en', status: 'Workspace status', toggleTerminal: 'Toggle terminal', toggleLeft: 'Toggle left pane', protectedMode: 'Protected' },
] as const)('places status and layout actions beside the terminal tabs in $locale', ({ locale, status, toggleTerminal, toggleLeft, protectedMode }) => {
  setLocalePreference(locale)
  const onLeft = vi.fn()
  const view = render(<>
    <OperationalWorkbench session={{ id: 'unified', project_path: '/work' } as Session} chats={[]} activeChatId="" events={[]} visible height={275} onHeight={vi.fn()} onOpen={vi.fn()} onClose={vi.fn()} terminal={() => <div>Owned terminal</div>}/>
    <WorkbenchStatusBar mode="editor" executionMode="protected" automationMode="manual" terminalOpen activeExecutions={0} layout={{ leftOpen: true, rightOpen: false, terminalOpen: true, focusMode: false, onLeft, onRight: vi.fn(), onTerminal: vi.fn(), onFocus: vi.fn(), onRestore: vi.fn() }}/>
  </>)
  const outlet = view.container.querySelector('[data-workbench-status-outlet]')!
  expect(outlet.contains(screen.getByLabelText(status))).toBe(true)
  expect(outlet.parentElement?.contains(screen.getByRole('tab', { name: 'Terminal' }))).toBe(true)
  expect(view.container.querySelectorAll('.workbench-status-bar')).toHaveLength(1)
  expect(screen.queryByRole('button', { name: toggleTerminal })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: toggleLeft }))
  expect(onLeft).toHaveBeenCalledOnce()
  expect(screen.getByText(protectedMode)).toBeTruthy()
})
