import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NativeRuntimeSettings } from './NativeRuntimeSettings'
import type { NativeStatus } from '../../../../lib/desktop/native-runtime'

afterEach(() => { delete window.wharnessDesktop })
const configuration = { dockerEnabled:true,dockerHost:'',dockerContext:'',terminalShell:'',toolsDirectory:'',runnerImage:'runner:local' }
function bridge(result: NativeStatus) {
 const runtime = { status:vi.fn().mockResolvedValue(result), save:vi.fn().mockResolvedValue({ok:true,restartRequired:true}), restart:vi.fn().mockResolvedValue({ok:true}) }
 Object.defineProperty(window,'wharnessDesktop',{configurable:true,value:{nativeRuntime:runtime}})
 return runtime
}
it('configures native tools and requires the explicit restart action after saving', async () => {
 const runtime=bridge({supported:true,configuration,contexts:['desktop-linux'],docker:{installed:true,available:false,version:''},terminal:{available:true,shell:'C:\\Git\\bin\\bash.exe',backend:'ConPTY'}})
 render(<NativeRuntimeSettings/> )
 fireEvent.change(await screen.findByRole('combobox',{name:'Contexto Docker'}),{target:{value:'desktop-linux'}})
 fireEvent.change(screen.getByRole('textbox',{name:'Pasta adicional de ferramentas'}),{target:{value:'D:\\Tools'}})
 fireEvent.click(screen.getByRole('button',{name:'Testar ligação'}))
 await waitFor(()=>expect(runtime.status).toHaveBeenCalledWith(expect.objectContaining({dockerContext:'desktop-linux',toolsDirectory:'D:\\Tools'})))
 fireEvent.click(screen.getByRole('button',{name:'Guardar configuração nativa'}))
 const restart=await screen.findByRole('button',{name:'Aplicar e reiniciar serviços'})
 expect(runtime.save).toHaveBeenCalledWith(expect.objectContaining({dockerContext:'desktop-linux',toolsDirectory:'D:\\Tools'}))
 expect(screen.getByText(/fecha os terminais ativos/)).toBeTruthy()
 expect(runtime.restart).not.toHaveBeenCalled()
 await act(async()=>fireEvent.click(restart))
 expect(runtime.restart).toHaveBeenCalledTimes(1)
})
it('does not offer native configuration in the Compose or browser distribution', async () => {
 bridge({supported:false})
 const view=render(<NativeRuntimeSettings/> )
 await waitFor(()=>expect(view.container.textContent).toBe(''))
})
it('surfaces a save error without restarting services', async () => {
 const runtime=bridge({supported:true,configuration})
 runtime.save.mockRejectedValue(new Error('Caminho inválido.'))
 render(<NativeRuntimeSettings/> )
 fireEvent.click(await screen.findByRole('button',{name:'Guardar configuração nativa'}))
 expect(await screen.findByRole('alert')).toHaveProperty('textContent','Caminho inválido.')
 expect(runtime.restart).not.toHaveBeenCalled()
})
