import {fireEvent,render,screen} from '@testing-library/react'
import {expect,it,vi} from 'vitest'
import {EditorSearchPalette} from '../EditorSearchPalette'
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
