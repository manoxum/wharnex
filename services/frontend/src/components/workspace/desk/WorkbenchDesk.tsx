import { useState, type CSSProperties, type ReactNode } from 'react'
import { useUtilityDock } from './useUtilityDock'
import { TaskDetailOutlet } from './TaskDetailOutlet'
import { DeskCanvasHeading } from './DeskCanvasHeading'
import type { WorkspaceMode } from '../../../types'
import type { WorkspaceSplitDirection } from '../../../lib/workspace/layout/workspaceSurface'
import { EditorAssistantScope } from '../../presentation/workbench/assistant'
import { EditorAssistantHeader, EditorAssistantLauncher } from './assistant'

type Props = {
  mode: WorkspaceMode
  primaryDestination?: boolean
  taskCanvas?: boolean
  editor: ReactNode
  agent: ReactNode
  utility: ReactNode
  left: ReactNode
  right: ReactNode
  assistant: boolean
  allowAssistant?: boolean
  toolsVisible?: boolean
  onToggleAssistant: () => void
  split?: { direction: WorkspaceSplitDirection; ratio: number; content: ReactNode }
}

export function WorkbenchDesk({ mode, primaryDestination = true, taskCanvas = false, editor, agent, utility, left, right, assistant, allowAssistant = true, toolsVisible = true, onToggleAssistant, split }: Props) {
  const utilityDock = useUtilityDock()
  const [assistantOutlet, setAssistantOutlet] = useState<HTMLDivElement | null>(null)
  const [taskOutlet, setTaskOutlet] = useState<HTMLDivElement | null>(null)
  const editorActive = mode === 'editor'
  const companion = editorActive && assistant && allowAssistant && !split
  const coveredByAssistant = companion ? '@max-[659px]/desk:invisible' : ''
  const splitStyle = split ? { '--workspace-split-primary': `${Math.round(split.ratio * 1000) / 10}%` } as CSSProperties : undefined
  const insights = toolsVisible && !split && editorActive
    ? 'min-[1100px]:has-[>[data-panel-side=left][data-panel-tool=git]:not([hidden])_[data-git-view=contributors]]:[&>[data-workbench-centre]]:!hidden min-[1100px]:[&>[data-panel-side=left][data-panel-tool=git]:not([hidden]):has([data-git-view=contributors])]:!flex-1 min-[1100px]:[&>[data-panel-side=left][data-panel-tool=git]:not([hidden]):has([data-git-view=contributors])]:!w-auto min-[1100px]:has-[>[data-panel-side=left][data-panel-tool=git]:not([hidden])_[data-git-view=contributors]]:[&>.workspace-side-splitter-left]:!hidden'
    : ''
  const primaryCanvas = toolsVisible && !split
    ? 'has-[>[data-panel-primary=true]:not([hidden])]:[&>[data-workbench-centre]]:!hidden [&>[data-panel-primary=true]:not([hidden])]:!flex-1 [&>[data-panel-primary=true]:not([hidden])]:!w-auto [&>[data-panel-primary=true]:not([hidden])]:!max-w-none has-[>[data-panel-primary=true][data-panel-side=left]:not([hidden])]:[&>.workspace-side-splitter-left]:!hidden has-[>[data-panel-primary=true][data-panel-side=right]:not([hidden])]:[&>.workspace-side-splitter-right]:!hidden'
    : ''
  const tasks = taskCanvas && toolsVisible && !split
    ? 'has-[>[data-panel-tool=tasks]:not([hidden])]:[&>[data-workbench-centre]]:!hidden [&>[data-panel-tool=tasks]:not([hidden])]:!flex-1 [&>[data-panel-tool=tasks]:not([hidden])]:!w-auto [&>[data-panel-tool=tasks]:not([hidden])]:!max-w-none [&>.workspace-side-splitter]:!hidden [&>[data-panel-tool=tasks]]:!m-0 [&>[data-panel-tool=tasks]]:!rounded-none [&>[data-panel-tool=tasks]]:!border-0 [&>[data-panel-tool=tasks]]:!bg-whx-bg min-[1500px]:has-[[data-task-detail]]:[&>[data-panel-tool=tasks]]:!mr-[420px]'
    : ''
  return <TaskDetailOutlet.Provider value={taskOutlet}><div className={`workspace-main-row @container/workbench [--desk-navigation-width:224px] max-[900px]:[--desk-navigation-width:48px] has-[>[data-navigation-collapsed=true]]:[--desk-navigation-width:48px] !relative !bg-whx-bg !pb-[var(--desk-utility-height)] ${insights} ${primaryCanvas} ${tasks}`} style={{ '--desk-utility-height': `${utilityDock.height}px` } as CSSProperties} data-workbench-desk data-primary-destination={primaryDestination} data-task-catalog={Boolean(tasks)}>
    {left}
    <div className="workspace-center-column @container/desk relative min-w-0 !p-1 max-[900px]:!p-1 has-[[data-task-detail]]:[&_.agent-inspector-stage]:invisible has-[[data-task-detail]]:[&_[data-engine-pane-heading]]:invisible" data-workbench-centre>
      <DeskCanvasHeading mode={mode}/>
      <div className={`workspace-surface-content ${split ? `is-split split-${split.direction}` : ''}`} style={splitStyle}>
        <div className={`workspace-surface-primary relative !grid !gap-1 !min-h-0 !min-w-0 !grid-rows-[minmax(0,1fr)] ${companion ? '!grid-cols-[minmax(0,1fr)] @min-[660px]/desk:!grid-cols-[minmax(0,1fr)_minmax(260px,37%)]' : '!grid-cols-[minmax(0,1fr)]'}`} data-editor-assistant={companion}>
          <div className={`relative col-start-1 row-start-1 min-h-0 min-w-0 ${editorActive ? 'flex' : 'hidden'} ${coveredByAssistant}`} aria-hidden={!editorActive} data-desk-editor>
            {editor}
            {allowAssistant && !split && !assistant && <EditorAssistantLauncher onShow={onToggleAssistant}/>}
          </div>
          <div className={`min-h-0 min-w-0 ${companion ? 'absolute inset-0 z-20 flex flex-col overflow-hidden bg-whx-bg @min-[660px]/desk:relative @min-[660px]/desk:col-start-2 @min-[660px]/desk:row-span-1 @min-[660px]/desk:row-start-1 @min-[660px]/desk:ml-0 @min-[660px]/desk:rounded-xl @min-[660px]/desk:border @min-[660px]/desk:border-whx-border-soft [&>.agent-workspace]:!border-0 [&>.agent-workspace]:!rounded-none [&>.agent-workspace]:!bg-transparent [&>.agent-workspace]:!grid-rows-[0px_minmax(0,1fr)_auto]' : `col-start-1 row-start-1 ${editorActive ? 'hidden' : 'flex'}`}`} aria-hidden={editorActive && !companion} data-desk-chat>
            {companion && <EditorAssistantHeader onHide={onToggleAssistant} outletRef={setAssistantOutlet}/>}
            <EditorAssistantScope active={editorActive} headerOutlet={companion ? assistantOutlet : null}>{agent}</EditorAssistantScope>
          </div>
        </div>
        {split?.content}
      </div>
      {!tasks && <div ref={setTaskOutlet} className="pointer-events-none absolute inset-0 z-[70] flex min-h-0 min-w-0 justify-end empty:hidden"/>}
    </div>
    {right}
    <div ref={utilityDock.ref} data-desk-utility className="absolute bottom-0 left-0 right-0 z-40 min-w-0 border-t border-whx-border bg-whx-surface [[data-tool-rail=bottom]_&]:left-0 has-[>.workbench-operational-panel[data-expanded=true]]:border-whx-border [&>.workbench-operational-panel]:!bg-whx-surface">{utility}</div>
    {tasks && <div ref={setTaskOutlet} data-task-canvas-outlet className="pointer-events-none absolute top-0 bottom-[var(--desk-utility-height)] left-[var(--desk-navigation-width)] right-0 z-[70] flex min-h-0 min-w-0 justify-end empty:hidden max-[900px]:left-14"/>}
  </div></TaskDetailOutlet.Provider>
}
