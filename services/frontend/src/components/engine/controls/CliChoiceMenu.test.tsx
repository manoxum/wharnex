import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CliChoiceMenu } from './CliChoiceMenu'
import { Icon } from '../../presentation/chrome/Icon'
import { ControlPopover } from '../../presentation/workbench'

const options = [{ value: 'one', label: 'Um' }, { value: 'two', label: 'Dois' }]
const props = { label: 'Escolha CLI', title: 'Escolher', icon: <Icon name="shield"/>, value: 'one', options }

describe('CLI choice menus', () => {
  it('portals the menu, focuses the selection, navigates and restores focus on Escape', () => {
    const { container } = render(<CliChoiceMenu {...props} onChange={vi.fn()}/>)
    const trigger = screen.getByRole('button', { name: props.label })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const list = screen.getByRole('listbox')
    expect(container.contains(list)).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Um' }))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Dois' }))
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('keeps the owning popup open during nested focus and pointer input', () => {
    const change = vi.fn()
    render(<ControlPopover label="Conta"><CliChoiceMenu {...props} onChange={change}/></ControlPopover>)
    fireEvent.click(screen.getByRole('button', { name: 'Conta' }))
    fireEvent.click(screen.getByRole('button', { name: props.label }))
    const choice = screen.getByRole('option', { name: 'Dois' })
    fireEvent.pointerDown(choice)
    fireEvent.click(choice)
    expect(change).toHaveBeenCalledWith('two')
    expect(screen.getByRole('dialog', { name: 'Conta' })).toBeTruthy()
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: props.label }))
    fireEvent.keyDown(screen.getByRole('option', { name: 'Um' }), { key: 'Escape' })
    expect(screen.getByRole('dialog', { name: 'Conta' })).toBeTruthy()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('dismisses outside and leaves disabled choices inert', () => {
    const { rerender } = render(<CliChoiceMenu {...props} onChange={vi.fn()}/>)
    fireEvent.click(screen.getByRole('button', { name: props.label }))
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('listbox')).toBeNull()
    rerender(<CliChoiceMenu {...props} disabled onChange={vi.fn()}/>)
    fireEvent.click(screen.getByRole('button', { name: props.label }))
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
