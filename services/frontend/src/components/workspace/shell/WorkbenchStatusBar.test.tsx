import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { WorkbenchStatusBar } from './WorkbenchStatusBar'

vi.mock('../bundles', () => ({ BundleConsumption: () => null }))

describe('workspace status presentation', () => {
  it('announces active work and clears the live status when it finishes', () => {
    const { rerender } = render(<WorkbenchStatusBar mode="editor" executionMode="protected" automationMode="manual" terminalOpen={false} activeExecutions={2}/>)
    expect(screen.getByRole('status').textContent).toBe('2 em execução')
    expect(screen.getByText('Protegido')).toBeTruthy()
    rerender(<WorkbenchStatusBar mode="editor" executionMode="protected" automationMode="manual" terminalOpen={false} activeExecutions={0}/>)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it.each(['full', 'unprotected'] as const)('keeps host access explicit in %s mode', (executionMode) => {
    render(<WorkbenchStatusBar mode="agent" executionMode={executionMode} automationMode="manual" terminalOpen activeExecutions={0}/>)
    expect(screen.getByText(executionMode === 'full' ? 'Host direto · Full' : 'Host direto · Unprotected')).toBeTruthy()
    expect(screen.getByText('Terminal aberto')).toBeTruthy()
  })
})
