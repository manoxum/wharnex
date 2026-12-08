import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { BranchDirectory } from './BranchDirectory'
import type { GitBranch } from '../../../../../types'

it('filters branch names and location while retaining switch, copy and protected current-branch actions', () => {
  const branch = {name:'main',current:true,ahead:0,behind:0,has_upstream:false,commit_sha:'abc'} as GitBranch
  const onSwitch = vi.fn(), onCopy = vi.fn()
  render(<BranchDirectory branches={[branch,{...branch,name:'origin/feature',current:false,remote:'origin',has_counterpart:false}]} disabled={false} allowCurrentSwitch={false} onSwitch={onSwitch} onCopy={onCopy} onDelete={vi.fn()}/>)
  expect(screen.getByText('Sem upstream')).toBeTruthy()
  expect(screen.queryByRole('button',{name:'Remover branch main'})).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Copiar nome da branch main'}))
  expect(onCopy).toHaveBeenCalledWith('main')
  fireEvent.change(screen.getByRole('searchbox',{name:'Pesquisar branch'}),{target:{value:'feature'}})
  expect(screen.queryByText('main')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Criar branch local a partir de origin/feature'}))
  expect(onSwitch).toHaveBeenCalledWith('origin/feature')
  fireEvent.change(screen.getByRole('searchbox',{name:'Pesquisar branch'}),{target:{value:'nonexistent'}})
  expect(screen.getByText('Nenhuma branch corresponde à pesquisa.')).toBeTruthy()
})
