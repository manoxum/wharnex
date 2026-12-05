import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { GitOverview } from '../../../../types'
import { GitQuickMenu } from './GitQuickMenu'
const overview={available:true,current_branch:'main',branches:[{name:'main',current:true,ahead:0,behind:0,commit_sha:'abc',subject:'Initial'},{name:'feature/large-menu',current:false,ahead:2,behind:0,commit_sha:'def',subject:'Feature change'}]} as GitOverview
it('filters branches and selects a target without executing a Git operation',()=>{
  const pick=vi.fn(),change=vi.fn(),fetch=vi.fn()
  render(<div><button>Badge</button><GitQuickMenu overview={overview} entries={[]} branch="main" disabled={false} workingCount={8} outgoingCount={2} onPick={pick} onCopy={vi.fn()} onSwitch={change} actions={<button onClick={fetch}>Fetch</button>} notice=""/></div>)
  fireEvent.click(screen.getByRole('tab',{name:'Branches'}))
  const search=screen.getByRole('textbox',{name:'Find branch'})
  fireEvent.change(search,{target:{value:'large-menu'}})
  const menu=screen.getByRole('menu',{name:'Branches disponíveis'})
  expect(within(menu).queryByRole('menuitem',{name:/main/})).toBeNull()
  fireEvent.keyDown(search,{key:'ArrowDown'})
  expect(document.activeElement).toBe(within(menu).getByRole('menuitem',{name:/feature/}))
  fireEvent.click(document.activeElement!)
  expect(pick).toHaveBeenCalledWith('feature/large-menu');expect(change).not.toHaveBeenCalled()
  expect(screen.getByRole('button',{name:'Fetch'})).toBeTruthy()
  expect(screen.queryByRole('menu',{name:'Branches disponíveis'})).toBeNull()
})
it('filters unavailable repositories and keeps operation actions reachable',()=>{
  const entries=[{repository:{path:'services/worker',label:'services/worker',root:false,available:false}}] as never
  render(<GitQuickMenu overview={overview} entries={entries} branch="main" disabled={false} workingCount={0} outgoingCount={0} onPick={vi.fn()} onCopy={vi.fn()} onSwitch={vi.fn()} actions={<button>Push</button>} notice=""/>)
  fireEvent.click(screen.getByRole('tab',{name:'Repositories'}))
  expect(screen.getByText('Unavailable')).toBeTruthy()
  fireEvent.change(screen.getByRole('textbox',{name:'Find repository'}),{target:{value:'missing'}})
  expect(screen.getByText('No matching repositories.')).toBeTruthy()
  expect(screen.getByRole('button',{name:'Push'})).toBeTruthy()
})
