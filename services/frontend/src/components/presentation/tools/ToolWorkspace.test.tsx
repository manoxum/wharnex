import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ToolMetrics, ToolSearch } from './ToolWorkspace'

describe('shared tool workspaces', () => {
  it('keeps metric labels associated with zero and unknown values', () => {
    render(<ToolMetrics label="Estado" items={[{ label: 'Ativas', value: 0 }, { label: 'Por carregar', value: '—' }]}/> )
    const metrics = screen.getByLabelText('Estado')
    expect(within(metrics).getByText('Ativas').parentElement?.querySelector('dd')?.textContent).toBe('0')
    expect(within(metrics).getByText('Por carregar').parentElement?.querySelector('dd')?.textContent).toBe('—')
  })
  it('supports typing and explicit clearing without triggering an external action', () => {
    const change = vi.fn()
    render(<ToolSearch label="Pesquisar recursos" value="atlas" onChange={change}/> )
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'orion' } })
    expect(change).toHaveBeenCalledWith('orion')
    fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisar recursos' }))
    expect(change).toHaveBeenLastCalledWith('')
  })
})
