import { fireEvent, render, screen, within } from '@testing-library/react'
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
it('groups an uploaded image with project references and lets the user remove it', () => {
  const image = new File(['image'], 'mock.png', { type: 'image/png' })
  const remove = vi.fn()
  render(<ComposerContextTray session={session} directives={[directive]} attachments={[image]} chatFiles={[]} libraryArtifacts={[]} projectTodos={[]} onRemoveFile={remove} onRemoveDirective={vi.fn()}/>)
  const group = within(screen.getByRole('region', { name: 'Message references' }))
  expect(group.getByText('2')).toBeTruthy()
  expect(group.getByRole('button', { name: 'Abrir mock.png no Wharnex' })).toBeTruthy()
  fireEvent.click(group.getByRole('button', { name: 'Hide reference previews' }))
  expect(group.queryByRole('button', { name: 'Abrir mock.png no Wharnex' })).toBeNull()
  fireEvent.click(group.getByRole('button', { name: 'Show reference previews' }))
  expect(group.getByRole('button', { name: 'Visualizar referência @ref linked' })).toBeTruthy()
  expect(group.getByRole('button', { name: 'Abrir mock.png no Wharnex' })).toBeTruthy()
  fireEvent.click(group.getByRole('button', { name: 'Remover mock.png' }))
  expect(remove).toHaveBeenCalledWith(image)
})
