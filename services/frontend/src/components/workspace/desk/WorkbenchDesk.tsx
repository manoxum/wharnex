import { useState, type CSSProperties, type ReactNode } from 'react'
import { AssistantWidthHandle } from './assistant/AssistantWidth'
import { useAssistantWidth } from './assistant/useAssistantWidth'
import { useUtilityDock } from './useUtilityDock'
import { TaskDetailOutlet } from './TaskDetailOutlet'
import { DeskCanvasHeading } from './DeskCanvasHeading'
import type { WorkspaceMode } from '../../../types'
import type { WorkspaceSplitDirection } from '../../../lib/workspace/layout/workspaceSurface'
import { AssistantActivityContext, EditorAssistantScope, type AssistantActivitySource } from '../../presentation/workbench/assistant'
import { EditorAssistantHeader, EditorAssistantLauncher, assistantDeskLayout } from './assistant'

type Props = {
  mode: WorkspaceMode
  primaryDestination?: boolean
  taskCanvas?: boolean
  editor: ReactNode
  agent: ReactNode
  utility: ReactNode
  left: ReactNode
  right: ReactNode
  activeTool?: string
  assistant: boolean
  assistantActivity?: AssistantActivitySource
  allowAssistant?: boolean
  toolsVisible?: boolean
  onToggleAssistant: () => void
  split?: { direction: WorkspaceSplitDirection; ratio: number; content: ReactNode }
}

export function WorkbenchDesk({ mode, primaryDestination = true, taskCanvas = false, editor, agent, utility, left, right, assistant, assistantActivity, activeTool = '', allowAssistant = true, toolsVisible = true, onToggleAssistant, split }: Props) {
  const utilityDock = useUtilityDock()
  const [assistantOutlet, setAssistantOutlet] = useState<HTMLDivElement | null>(null)
  const [taskOutlet, setTaskOutlet] = useState<HTMLDivElement | null>(null)
  const editorActive = mode === 'editor'
  const toolActive = Boolean(activeTool) && toolsVisible && !split
  const compact = editorActive || toolActive
  const editorVisible = editorActive && !toolActive
  const companion = compact && assistant && allowAssistant && !split
  const assistantWidth = useAssistantWidth(companion, toolActive)
  const toolLayout = toolActive ? assistantDeskLayout(companion) : undefined
  const chatVisible = !compact || companion
  const editorCompanion = companion && !toolActive
  const coveredByAssistant = companion ? '@max-[659px]/desk:invisible' : ''
  const splitStyle = split ? { '--workspace-split-primary': `${Math.round(split.ratio * 1000) / 10}%` } as CSSProperties : undefined
  const insights = toolsVisible && !split && editorActive && !toolActive
    ? 'min-[1100px]:has-[>[data-panel-side=left][data-panel-tool=git]:not([hidden])_[data-git-view=contributors]]:[&>[data-workbench-centre]]:!hidden min-[1100px]:[&>[data-panel-side=left][data-panel-tool=git]:not([hidden]):has([data-git-view=contributors])]:!flex-1 min-[1100px]:[&>[data-panel-side=left][data-panel-tool=git]:not([hidden]):has([data-git-view=contributors])]:!w-auto min-[1100px]:has-[>[data-panel-side=left][data-panel-tool=git]:not([hidden])_[data-git-view=contributors]]:[&>.workspace-side-splitter-left]:!hidden'
    : ''
  const primaryCanvas = toolsVisible && !split
    ? `${!toolActive ? 'has-[>[data-panel-primary=true]:not([hidden])]:[&>[data-workbench-centre]]:!hidden' : ''} [&>[data-panel-primary=true]:not([hidden])]:!flex-1 [&>[data-panel-primary=true]:not([hidden])]:!w-auto [&>[data-panel-primary=true]:not([hidden])]:!max-w-none has-[>[data-panel-primary=true][data-panel-side=left]:not([hidden])]:[&>.workspace-side-splitter-left]:!hidden has-[>[data-panel-primary=true][data-panel-side=right]:not([hidden])]:[&>.workspace-side-splitter-right]:!hidden`
    : ''
  const tasks = taskCanvas && toolsVisible && !split
    ? `${!toolActive ? 'has-[>[data-panel-tool=tasks]:not([hidden])]:[&>[data-workbench-centre]]:!hidden' : ''} [&>[data-panel-tool=tasks]:not([hidden])]:!flex-1 [&>[data-panel-tool=tasks]:not([hidden])]:!w-auto [&>[data-panel-tool=tasks]:not([hidden])]:!max-w-none [&>.workspace-side-splitter]:!hidden [&>[data-panel-tool=tasks]]:!m-0 [&>[data-panel-tool=tasks]]:!rounded-none [&>[data-panel-tool=tasks]]:!border-0 [&>[data-panel-tool=tasks]]:!bg-whx-bg min-[1500px]:has-[[data-task-detail]]:[&>[data-panel-tool=tasks]]:!mr-[420px]`
    : ''
  return <AssistantActivityContext.Provider value={chatVisible ? undefined : assistantActivity}><TaskDetailOutlet.Provider value={taskOutlet}><div className={`workspace-main-row @container/workbench [--desk-navigation-width:224px] max-[900px]:[--desk-navigation-width:48px] has-[>[data-navigation-collapsed=true]]:[--desk-navigation-width:48px] !relative !bg-whx-bg !pb-[var(--desk-utility-height)] ${insights} ${primaryCanvas} ${tasks} ${toolLayout?.root || ''}`} style={{ '--desk-utility-height': `${utilityDock.height}px`, '--assistant-width': assistantWidth.width ? `${assistantWidth.width}px` : undefined } as CSSProperties} data-workbench-desk data-primary-destination={primaryDestination} data-task-catalog={Boolean(tasks)}>
    {left}
    <div className={`workspace-center-column ${toolLayout?.centre || ''} @container/desk relative min-w-0 !p-1 max-[900px]:!p-1 has-[[data-task-detail]]:[&_.agent-inspector-stage]:invisible has-[[data-task-detail]]:[&_[data-engine-pane-heading]]:invisible`} data-workbench-centre>
      <DeskCanvasHeading mode={mode}/>
      <div className={`workspace-surface-content ${split ? `is-split split-${split.direction}` : ''}`} style={splitStyle}>
        <div className={`workspace-surface-primary relative !grid !gap-1 !min-h-0 !min-w-0 !grid-rows-[minmax(0,1fr)] ${editorCompanion ? '!grid-cols-[minmax(0,1fr)] @min-[660px]/desk:!grid-cols-[minmax(0,1fr)_minmax(0,var(--assistant-width,37%))]' : '!grid-cols-[minmax(0,1fr)]'}`} data-editor-assistant={companion}>
          <div className={`relative col-start-1 row-start-1 min-h-0 min-w-0 ${editorVisible ? 'flex' : 'hidden'} ${coveredByAssistant}`} aria-hidden={!editorVisible} data-desk-editor>
            {editor}
            {!toolActive && allowAssistant && !split && !assistant && <EditorAssistantLauncher onShow={onToggleAssistant}/>}
          </div>
          <div ref={assistantWidth.panel} className={`relative min-h-0 min-w-0 ${companion ? 'absolute inset-0 z-20 flex flex-col overflow-hidden bg-whx-bg @min-[660px]/desk:relative @min-[660px]/desk:col-start-2 @min-[660px]/desk:row-span-1 @min-[660px]/desk:row-start-1 @min-[660px]/desk:ml-0 @min-[660px]/desk:border-l @min-[660px]/desk:border-whx-border-soft [&>.agent-workspace]:!border-0 [&>.agent-workspace]:!rounded-none [&>.agent-workspace]:!bg-transparent [&>.agent-workspace]:!grid-rows-[0px_minmax(0,1fr)_auto]' : `col-start-1 row-start-1 ${editorVisible ? 'hidden' : 'flex'}`} ${toolActive && companion ? '!relative !inset-auto !col-start-1 !row-start-1 !m-0 !h-full !rounded-none !border-y-0 !border-r-0 !border-l !border-solid !border-whx-border-soft' : ''}`} aria-hidden={compact && !companion} data-desk-chat>
            {companion && <AssistantWidthHandle control={assistantWidth} tool={toolActive}/>}
            {companion && <EditorAssistantHeader onHide={onToggleAssistant} outletRef={setAssistantOutlet}/>}
            <EditorAssistantScope active={compact} headerOutlet={companion ? assistantOutlet : null}>{agent}</EditorAssistantScope>
          </div>
        </div>
        {split?.content}
      </div>
      {!tasks && <div ref={setTaskOutlet} className="pointer-events-none absolute inset-0 z-[70] flex min-h-0 min-w-0 justify-end empty:hidden"/>}
    </div>
    {right}
    {toolActive && allowAssistant && !assistant && <div className="absolute bottom-[calc(var(--desk-utility-height)+12px)] right-[calc(var(--desk-right-rail-width)+12px)] z-[80]"><EditorAssistantLauncher onShow={onToggleAssistant}/></div>}
    <div ref={utilityDock.ref} data-desk-utility className="absolute bottom-0 left-0 right-0 z-40 min-w-0 border-t border-whx-border bg-whx-surface [[data-tool-rail=bottom]_&]:left-0 has-[>.workbench-operational-panel[data-expanded=true]]:border-whx-border [&>.workbench-operational-panel]:!bg-whx-surface">{utility}</div>
    {tasks && <div ref={setTaskOutlet} data-task-canvas-outlet className={`${toolActive && companion ? '@min-[901px]/workbench:!right-[var(--assistant-width,min(380px,38%))]' : ''} pointer-events-none absolute top-0 bottom-[var(--desk-utility-height)] left-[var(--desk-navigation-width)] right-0 z-[70] flex min-h-0 min-w-0 justify-end empty:hidden max-[900px]:left-14`}/>}
  </div></TaskDetailOutlet.Provider></AssistantActivityContext.Provider>
}
