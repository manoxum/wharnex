import { translate as uiText } from '../../../../../lib/workspace/localization'
import { useEffect, useRef, useState } from 'react'
import { announceHeaderPopover, subscribeOtherHeaderPopover } from '../../../../../lib/desktop/bridge/headerPopover'
import { removeRecent } from '../../../../../lib/chat/history/workspaceMemory'
import { copyEditorText } from '../../../../../lib/editor/files'
import { ProjectTrigger } from './ProjectTrigger'
import { Icon } from '../../../../presentation/chrome/Icon'
import { useFolderPicker } from '../../home/project-launch/useFolderPicker'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

export function ProjectMenu({ path, recent = [], busy, onOpen, onSettings, onHome }: { path: string; recent?: string[]; busy: boolean; onOpen?: (path:string) => void; onSettings: () => void; onHome: () => void }) {
  const [open,setOpen]=useState(false)
  const [anchor,setAnchor]=useState({left:8,top:64,width:220})
  const [notice,setNotice]=useState('')
  const [forgotten,setForgotten]=useState<string[]>([])
  const trigger=useRef<HTMLButtonElement>(null)
  const panel=useRef<HTMLDivElement>(null)
  const {choose,picker}=useFolderPicker()
  function close(restore=false){setOpen(false);if(restore)trigger.current?.focus()}
  useEffect(()=>subscribeOtherHeaderPopover('project-list',()=>setOpen(false)),[])
  useEffect(()=>{
    if(!open)return
    const outside=(event:Event)=>{if(event.target instanceof Node&&!trigger.current?.contains(event.target)&&!panel.current?.contains(event.target))setOpen(false)}
    document.addEventListener('pointerdown',outside,true);document.addEventListener('focusin',outside,true)
    return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true)}
  },[open])
  async function browse(){
    setNotice('')
    try{const picked=await choose('Open project folder',path);if(picked)onOpen?.(picked)}catch(error){setNotice(error instanceof Error?error.message:'Could not open project folder')}
  }
  async function copyPath(){try{await copyEditorText(path);setNotice('Project path copied')}catch(error){setNotice(error instanceof Error?error.message:'Could not copy project path')}}
  return <div className="relative min-w-0">
    <ProjectTrigger path={path} open={open} busy={busy} triggerRef={trigger} onClick={()=>{
      if(open)return close()
      announceHeaderPopover('project-list');const rect=trigger.current!.getBoundingClientRect();setAnchor({left:rect.left,top:rect.bottom+8,width:rect.width});setNotice('');setOpen(true)
    }}/>
    {open&&<WorkspaceSwitcher projects={[path]} recent={recent.filter(item=>!forgotten.includes(item))} activeProject={path} otherWindows={[]} busy={busy} anchor={anchor} panelRef={panel} onActivate={()=>close(true)} onUnbind={()=>onHome()} onFocus={()=>{}} onOpen={onOpen} onForget={target=>{removeRecent(target);setForgotten(items=>[...items,target])}} onBrowse={()=>void browse()} onClose={()=>close(true)} footer={<div className="grid gap-2.5">
      <div className="grid grid-cols-2 gap-2"><button type="button" aria-label={uiText('Abrir outro projeto…')} disabled={busy||!onOpen} onClick={()=>{close();void browse()}} className="flex min-h-9 items-center justify-center gap-2 rounded-lg border border-whx-primary bg-whx-primary px-3 text-whx-caption font-medium text-whx-on-primary hover:brightness-110 disabled:opacity-40"><Icon name="folder" size={15}/>Open folder</button><button type="button" aria-label="New or clone project…" disabled={busy} onClick={()=>{close();onHome()}} className="flex min-h-9 items-center justify-center gap-2 rounded-lg border border-whx-border bg-whx-surface px-3 text-whx-caption font-medium text-whx-text hover:bg-whx-hover"><Icon name="plus" size={15}/>New / clone</button></div>
      <div className="flex items-center justify-between gap-2"><button type="button" aria-label="Copy project path" onClick={()=>void copyPath()} className="flex min-h-7 items-center gap-2 rounded border-0 bg-transparent px-1 text-[11px] text-whx-faint hover:text-whx-text"><Icon name="copy" size={12}/>Copy path</button><button type="button" aria-label="Settings" onClick={()=>{close();onSettings()}} className="flex min-h-7 items-center gap-2 rounded border-0 bg-transparent px-1 text-[11px] text-whx-faint hover:text-whx-text"><Icon name="settings" size={12}/>Project settings</button></div>
      {notice&&<p role="status" className="m-0 text-whx-caption text-whx-faint">{notice}</p>}
    </div>}/>}
    {picker}
    {!open&&notice&&<span role="status" className="sr-only">{notice}</span>}
  </div>
}
