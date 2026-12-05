import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { ComposerContextTray } from './context'
const directive={kind:'ref',value:'linked',project:'linked',path:'',start:0,end:14} as const
const session={id:'test',project_path:'/work/demo',context:{manifest:{files:[]}}} as unknown as Session
it('keeps references included while their duplicate preview is collapsed',()=>{
  const remove=vi.fn()
  render(<ComposerContextTray session={session} directives={[directive]} attachments={[]} chatFiles={[]} libraryArtifacts={[]} projectTodos={[]} onRemoveFile={vi.fn()} onRemoveDirective={remove}/>)
  const toggle=screen.getByRole('button',{name:'Show reference previews'})
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('button',{name:/Visualizar referência/})).toBeNull()
  fireEvent.click(toggle)
  expect(screen.getByRole('button',{name:/Visualizar referência @ref linked/})).toBeTruthy()
  fireEvent.click(screen.getByRole('button',{name:'Hide reference previews'}))
  expect(remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'Show reference previews'}))
  fireEvent.click(screen.getByRole('button',{name:/Remover referência @ref linked/}))
  expect(remove).toHaveBeenCalledWith(directive)
})
it('keeps uploaded files visible independently of the reference disclosure',()=>{
  render(<ComposerContextTray session={session} directives={[directive]} attachments={[new File(['hello'],'notes.txt',{type:'text/plain'})]} chatFiles={[]} libraryArtifacts={[]} projectTodos={[]} onRemoveFile={vi.fn()} onRemoveDirective={vi.fn()}/>)
  expect(screen.getByText('notes.txt')).toBeTruthy()
  expect(screen.getByRole('button',{name:'Show reference previews'}).getAttribute('aria-expanded')).toBe('false')
})
