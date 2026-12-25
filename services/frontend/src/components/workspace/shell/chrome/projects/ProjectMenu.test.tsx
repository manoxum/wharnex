import { afterEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { rememberRecent } from '../../../../../lib/chat/history/workspaceMemory'
import { useRecentProjects } from '../../../../../lib/project/catalog'
import { ProjectMenu } from './ProjectMenu'
afterEach(()=>{localStorage.clear();vi.restoreAllMocks()})
it('opens a searchable project switcher and activates a recent project',async()=>{
  const open=vi.fn()
  render(<ProjectMenu path="/work/current" recent={['/work/current','/work/another']} busy={false} onOpen={open} onSettings={vi.fn()} onHome={vi.fn()}/>)
  fireEvent.click(screen.getByRole('button',{name:'Switch project: current'}))
  const search=screen.getByRole('textbox',{name:'Pesquisar projetos'})
  fireEvent.change(search,{target:{value:'another'}})
  fireEvent.keyDown(search,{key:'Enter'})
  expect(open).toHaveBeenCalledWith('/work/another')
  expect(screen.queryByRole('textbox',{name:'Pesquisar projetos'})).toBeNull()
})
it('pins projects without opening them and retains settings and project-home access',()=>{
  const open=vi.fn(),settings=vi.fn(),home=vi.fn()
  render(<ProjectMenu path="/work/current" recent={['/work/another']} busy={false} onOpen={open} onSettings={settings} onHome={home}/>)
  fireEvent.click(screen.getByRole('button',{name:'Switch project: current'}))
  fireEvent.click(screen.getByRole('button',{name:'Project actions for another'}))
  fireEvent.click(screen.getByRole('button',{name:'Fixar projeto another'}))
  expect(open).not.toHaveBeenCalled()
  expect(screen.getByRole('button',{name:'Desafixar projeto another'}).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button',{name:'Voltar aos projetos'}))
  fireEvent.click(screen.getByRole('button',{name:'Settings'}));expect(settings).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button',{name:'Switch project: current'}))
  fireEvent.click(screen.getByRole('button',{name:'New or clone project…'}));expect(home).toHaveBeenCalledOnce()
})
it('opens the directory picker and switches only after selecting a folder',async()=>{
  const open=vi.fn(),pickDirectory=vi.fn().mockResolvedValue({cancelled:false,path:'/work/picked'})
  window.wharnessDesktop={projects:{pickDirectory}} as never
  try{
    render(<ProjectMenu path="/work/current" busy={false} onOpen={open} onSettings={vi.fn()} onHome={vi.fn()}/>)
    fireEvent.click(screen.getByRole('button',{name:'Switch project: current'}))
    fireEvent.click(screen.getByRole('button',{name:'Abrir outro projeto…'}))
    await waitFor(()=>expect(open).toHaveBeenCalledWith('/work/picked'))
    expect(pickDirectory).toHaveBeenCalledWith({title:'Open project folder',defaultPath:'/work/current'})
  }finally{delete window.wharnessDesktop}
})

it('removes a recent project everywhere without opening it or touching its files',async()=>{
  const open=vi.fn(), requested=vi.fn().mockResolvedValue(new Response(null,{status:204}))
  vi.stubGlobal('fetch',requested);vi.stubGlobal('WebSocket',undefined)
  try{
    localStorage.setItem('wharnex.workspace.recents-imported.v1','1');rememberRecent('/work/old')
    function Menu(){const [recent]=useRecentProjects();return <ProjectMenu path="/work/current" recent={recent} busy={false} onOpen={open} onSettings={vi.fn()} onHome={vi.fn()}/>}
    render(<Menu/>)
    fireEvent.click(screen.getByRole('button',{name:'Switch project: current'}))
    fireEvent.click(screen.getByRole('button',{name:'Project actions for old'}))
    fireEvent.click(screen.getByRole('button',{name:'Remover old dos recentes'}))
    await waitFor(()=>expect(requested).toHaveBeenCalledWith(expect.stringContaining('/api/projects/history?project_path=%2Fwork%2Fold'),expect.objectContaining({method:'DELETE'})))
    expect(screen.queryByRole('button',{name:'old · /work/old'})).toBeNull();expect(open).not.toHaveBeenCalled()
  }finally{vi.unstubAllGlobals()}
})
