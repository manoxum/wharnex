import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button, Field, IconButton, Input } from './controls'
import { EmptyState, PanelHeader } from './content'

describe('shared workbench controls', () => {
  it('preserves labels, editing and disabled actions in the shared form', () => {
    const change = vi.fn()
    const save = vi.fn()
    render(<form>
      <Field label="Nome" description="Nome do projeto"><Input defaultValue="Atlas" onChange={change}/></Field>
      <Button icon="save" disabled onClick={save}>Guardar</Button>
    </form>)
    fireEvent.change(screen.getByRole('textbox', { name: /Nome/ }), { target: { value: 'Atlas IDE' } })
    expect(change).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(save).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Guardar' }).getAttribute('type')).toBe('button')
  })

  it('keeps panel actions named and independent of their visual icons', () => {
    const close = vi.fn()
    render(<PanelHeader title="Recursos" icon="workspace" actions={<IconButton icon="close" label="Fechar recursos" onClick={close}/>}/>)
    expect(screen.getByRole('heading', { name: 'Recursos' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar recursos' }))
    expect(close).toHaveBeenCalledOnce()
  })

  it('keeps an empty-state recovery action usable', () => {
    const retry = vi.fn()
    render(<EmptyState title="Sem resultados" description="Altere o filtro." action={<Button onClick={retry}>Limpar filtro</Button>}/> )
    expect(screen.getByText('Altere o filtro.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtro' }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
