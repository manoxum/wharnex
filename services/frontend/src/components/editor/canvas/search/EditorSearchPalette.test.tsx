import {fireEvent,render,screen,within} from '@testing-library/react'
import {expect,it,vi} from 'vitest'
import {EditorSearchPalette} from '../EditorSearchPalette'
import {api} from '../../../../lib/transport/http/api'
it('keeps file navigation in a native dialog with keyboard selection and Escape', () => {
 const onOpen=vi.fn(),onClose=vi.fn()
 render(<EditorSearchPalette mode="files" sessionId="test" files={[{path:'src/a.ts',name:'a.ts',kind:'file',size:1},{path:'src/b.ts',name:'b.ts',kind:'file',size:1}]} onOpen={onOpen} onClose={onClose}/>)
 const dialog=screen.getByRole('dialog',{name:'Localizar ficheiro'})
 expect(dialog.tagName).toBe('DIALOG')
 const input=screen.getByRole('textbox',{name:'Nome do ficheiro'})
 fireEvent.change(input,{target:{value:'src/'}})
 fireEvent.keyDown(input,{key:'ArrowDown'})
 fireEvent.keyDown(input,{key:'Enter'})
 expect(onOpen).toHaveBeenCalledWith('src/b.ts')
 fireEvent.keyDown(input,{key:'Escape'})
 expect(onClose).toHaveBeenCalled()
})

it('uses the initial selection and confirms before replacing all matches', async () => {
  const matches = [
    { path: 'a.ts', line: 1, column: 1, end_column: 4, sha256: 'original', preview: 'foo foo' },
    { path: 'a.ts', line: 1, column: 5, end_column: 8, sha256: 'original', preview: 'foo foo' },
  ]
  const search = vi.spyOn(api, 'searchWorkspace').mockResolvedValue({ matches, truncated: false })
  const onReplace = vi.fn().mockResolvedValue({ replaced: 2, failures: [] })
  try {
    render(<EditorSearchPalette mode="project" initialQuery="foo" sessionId="test" files={[]} onOpen={vi.fn()} onClose={vi.fn()} onReplace={onReplace}/>)
    const dialog = screen.getByRole('dialog', { name: 'Pesquisar em todo o projeto' })
    const palette = within(dialog)
    expect((palette.getByRole('textbox', { name: 'Texto a pesquisar' }) as HTMLTextAreaElement).value).toBe('foo')
    await palette.findAllByRole('option')
    expect(search).toHaveBeenCalledWith('test', expect.objectContaining({ query: 'foo' }))
    fireEvent.click(palette.getByRole('button', { name: 'Substituir…' }))
    fireEvent.change(palette.getByRole('textbox', { name: 'Texto de substituição' }), { target: { value: 'bar' } })
    fireEvent.click(palette.getByRole('button', { name: 'Substituir tudo' }))
    expect(onReplace).not.toHaveBeenCalled()
    fireEvent.click(palette.getByRole('button', { name: 'Confirmar 2 substituições' }))
    expect(onReplace).toHaveBeenCalledWith(matches, 'bar')
    await palette.findByText('2 substituições concluídas')
  } finally {
    search.mockRestore()
  }
})
