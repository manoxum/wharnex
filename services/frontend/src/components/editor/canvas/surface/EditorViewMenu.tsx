import { useEffect, useState } from 'react'
import { ControlPopover } from '../../../presentation/workbench'
import { loadEditorView, saveEditorView, subscribeEditorView, type EditorView } from './preferences'
export function EditorViewMenu() {
  const [view,setView] = useState(loadEditorView)
  useEffect(() => subscribeEditorView(() => setView(loadEditorView())),[])
  return <ControlPopover label="Editor view" icon="more-horizontal" alignment="end" density="compact"><div className="grid gap-3">
    {([['wrap','Word wrap'],['minimap','Minimap'],['sticky','Sticky headings']] as [keyof EditorView,string][]).map(([key,label]) => <label key={key} className="!flex !cursor-pointer !items-center !justify-between !gap-4 !text-whx-label"><span>{label}</span><input type="checkbox" checked={view[key]} onChange={event => setView(saveEditorView({...view,[key]:event.target.checked}))}/></label>)}
    <small className="text-whx-faint">Alt+Z toggles word wrap.</small>
  </div></ControlPopover>
}
