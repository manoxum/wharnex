import { useNativeDockerAvailable } from '../../../../lib/desktop/native-runtime'
import { useNavigationWidth } from './useNavigationWidth'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { selectUtility, useUtilityState } from '../operations/utilityNavigation'
import { navigateTools } from './toolNavigation'
import type { DragEvent } from 'react'
import { AdvancedToolMenu } from './AdvancedToolMenu'
import type { WorkspaceMode } from '../../../../types'
import type { WorkspaceRailSide, WorkspaceTool } from '../../../../lib/workspace/layout/workspaceRailLayout'
import type { Drawer } from '../../../../lib/workspace/layout/workspaceDrawer'
import { AssistantActivityMark } from '../../../presentation/workbench/assistant'
import { Icon } from '../../../presentation/chrome/Icon'
import { workspaceToolMeta, isWorkspaceTool } from '../workspaceToolPresentation'

const deskLabels: Partial<Record<WorkspaceTool, string>> = {
  tasks: 'Tarefas', project: 'Editor', git: 'Git', knowledge: 'Conhecimento', library: 'Biblioteca', 'cli-accounts': 'Contas', archive: 'Conversas guardadas', todo: 'TODO do projeto', agents: 'Gestão de agentes', evolution: 'Auto-evolução', errors: 'Erros de execução', database: 'Database Studio', docker: 'Docker', 'ui-testing': 'UI Lab', problems: 'Problemas', output: 'Saída de execução', terminal: 'Terminal',
}
const iconPress = 'motion-safe:[&>svg]:transition-transform motion-safe:active:[&>svg]:scale-85'
const TOOL_DRAG_TYPE = 'application/x-wharnex-workspace-tool'
type Group = 'development' | 'intelligence' | 'tools'
const GROUPS: Record<Group, string> = { development: 'Desenvolvimento', intelligence: 'Inteligência artificial', tools: 'Ferramentas e recursos' }
function toolGroup(tool: WorkspaceTool): Group {
  if (['project', 'git', 'problems', 'output', 'errors'].includes(tool)) return 'development'
  if (['agents', 'cli-accounts', 'archive', 'tasks', 'evolution'].includes(tool)) return 'intelligence'
  return 'tools'
}

export function WorkspaceNavigation({ side, tools, moreTools, pinnedTools, drawer, companionDrawer, deskLabelsVisible = false, terminalOpen, pendingCommitCount, savedChatCount, onToggle, onToggleTerminal, onMoveTool, onSettings, workspaceMode, onWorkspaceMode }: {
  workspaceMode?: WorkspaceMode; onWorkspaceMode?: (mode: WorkspaceMode) => void
  moreTools?: WorkspaceTool[]; side: WorkspaceRailSide; tools: WorkspaceTool[]; pinnedTools: WorkspaceTool[]; drawer: Drawer; companionDrawer?: Drawer; deskLabelsVisible?: boolean
  terminalOpen: boolean; pendingCommitCount: number; savedChatCount: number
  onToggle: (drawer: Exclude<Drawer, ''>) => void; onToggleTerminal: () => void
  onSettings?: () => void
  onMoveTool?: (tool: WorkspaceTool, side: WorkspaceRailSide | 'more', before?: WorkspaceTool, pinned?: boolean) => void
}) {
  const dockerAvailable = useNativeDockerAvailable()
  const allowed = (tool: WorkspaceTool) => tool !== 'docker' || dockerAvailable
  const utility = useUtilityState()
  const navigation = useNavigationWidth()
  const labelsExpanded = !navigation.collapsed
  const named = deskLabelsVisible && side === 'left'
  const primary = new Set<WorkspaceTool>(['tasks', 'project', 'git', 'knowledge', 'library', 'cli-accounts', 'docker'])
  const operationalOnly = new Set<WorkspaceTool>(['terminal', 'problems', 'output', 'errors'])
  const pinned = [...new Set(pinnedTools)].filter(tool => allowed(tool) && !operationalOnly.has(tool))
  const navigableTools = [...new Set([...tools, ...(side === 'left' ? moreTools || [] : [])])].filter(tool => allowed(tool) && !operationalOnly.has(tool) && !pinned.includes(tool))
  const advanced = named ? navigableTools.filter(tool => moreTools ? moreTools.includes(tool) : !primary.has(tool)) : []
  function drop(event: DragEvent, before?: WorkspaceTool, pinned = false, destination: WorkspaceRailSide | 'more' = side) {
    if (!onMoveTool) return
    event.preventDefault(); event.stopPropagation()
    const tool = event.dataTransfer.getData(TOOL_DRAG_TYPE) || event.dataTransfer.getData('text/plain')
    if (isWorkspaceTool(tool)) onMoveTool(tool, destination, before, pinned)
  }
  const allowDrop = (event: DragEvent) => { if (onMoveTool) { event.preventDefault(); event.dataTransfer.dropEffect = 'move' } }
  const renderTool = (tool: WorkspaceTool, pinned: boolean) => {
    const terminalActive = terminalOpen && utility.tool === 'terminal'
    const meta = workspaceToolMeta(tool, { terminalOpen: terminalActive, pendingCommitCount, savedChatCount })
    const operational = tool === 'terminal' || tool === 'problems' || tool === 'output'
    const active = (tool === 'tasks' || tool === 'project') && workspaceMode === 'agent' ? false : operational ? utility.visible && utility.tool === tool : drawer === meta.drawer || companionDrawer === meta.drawer || (tool === 'project' && workspaceMode === 'editor')
    const shortLabel = deskLabelsVisible && side === 'left' && deskLabels[tool]
    return <button key={tool} type="button" draggable={Boolean(onMoveTool)} data-workspace-tool={tool} data-pinned={String(pinned)}
      className={`relative !mx-auto !grid !size-9 !min-h-9 [[data-density=compact]_&]:!size-8 [[data-density=compact]_&]:!min-h-8 !shrink-0 !place-items-center [&_svg]:pointer-events-none [&>span]:pointer-events-none !rounded-lg !border-0 !p-0 !shadow-none transition-colors motion-reduce:transition-none ${iconPress} focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-whx-accent ${active ? 'active !bg-whx-accent-soft !text-whx-text before:absolute before:-left-1 before:top-2 before:h-5 before:w-0.5 before:rounded-full before:bg-whx-accent [[data-tool-rail=bottom]_&]:before:inset-x-2 [[data-tool-rail=bottom]_&]:before:top-auto [[data-tool-rail=bottom]_&]:before:bottom-0 [[data-tool-rail=bottom]_&]:before:h-0.5 [[data-tool-rail=bottom]_&]:before:w-auto' : '!bg-transparent !text-[var(--theme-navigation-text)] hover:!bg-[var(--theme-navigation-hover)] hover:!text-white'} ${tool === 'terminal' ? 'workspace-rail-terminal' : ''} ${shortLabel && labelsExpanded ? 'min-[901px]:!h-11 min-[901px]:!w-full min-[901px]:!grid-cols-[20px_minmax(0,1fr)] min-[901px]:!grid-rows-1 min-[901px]:!justify-items-start min-[901px]:!gap-3 min-[901px]:!px-3 [[data-tool-rail=bottom]_&]:!w-9 [[data-tool-rail=bottom]_&]:!grid-rows-none' : ''}`}
      onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData(TOOL_DRAG_TYPE, tool); event.dataTransfer.setData('text/plain', tool) }}
      onDragEnter={allowDrop} onDragOver={allowDrop} onDrop={(event) => drop(event, tool, pinned, advanced.includes(tool) ? 'more' : side)}
      onClick={() => {
        if (operational) { if (tool === 'terminal' && terminalActive) onToggleTerminal(); else selectUtility(tool) }
        else if (meta.drawer) {
          onToggle(meta.drawer)
        }
      }}
      aria-pressed={active} aria-label={meta.label}
      aria-description={uiText(GROUPS[toolGroup(tool)])} title={`${meta.title}${onMoveTool ? ` · ${uiText('arraste para reorganizar')}` : ''}`}>
      <Icon name={meta.icon} size={21}/>
      {shortLabel && <span aria-hidden="true" className={`max-w-full truncate px-0.5 text-whx-body leading-tight ${labelsExpanded ? 'hidden min-[901px]:block' : 'hidden'} [[data-tool-rail=bottom]_&]:!hidden`}>{uiText(shortLabel)}</span>}
      {Boolean(meta.badge) && <b className="!absolute !-right-0.5 !top-0 !grid !min-w-3.5 !place-items-center !rounded-full !bg-whx-accent !px-0.5 !text-[10px] !leading-[14px] !text-[color:var(--theme-bg)]" aria-hidden="true">{meta.badge! > 99 ? '99+' : meta.badge}</b>}
    </button>
  }
  const groups: Array<{ group: Group; tools: WorkspaceTool[] }> = []
  for (const tool of navigableTools.filter((tool) => !advanced.includes(tool))) {
    const group = toolGroup(tool)
    if (groups.at(-1)?.group === group) groups.at(-1)!.tools.push(tool)
    else groups.push({ group, tools: [tool] })
  }
  if (side === 'right' && deskLabelsVisible && !navigableTools.length && !pinned.length) return null
  return <aside className={`agent-activity-bar workspace-side-rail workspace-side-rail-${side} relative z-20 flex min-h-0 !box-border !min-w-0 !w-[48px] !basis-[48px] shrink-0 flex-col items-center gap-1 ${side === 'left' ? '!border-y-0 !border-l-0 !border-r !border-solid !border-whx-border [[data-tool-rail=bottom]_&]:!border-r-0' : '!border-0'} !bg-[var(--theme-navigation)] !text-[var(--theme-navigation-text)] px-1 py-1 [[data-tool-rail=bottom]_&]:absolute [[data-tool-rail=bottom]_&]:bottom-1 [[data-tool-rail=bottom]_&]:z-[90] [[data-tool-rail=bottom]_&]:h-10 [[data-tool-rail=bottom]_&]:w-auto [[data-tool-rail=bottom]_&]:max-w-[calc(100%-16px)] [[data-tool-rail=bottom]_&]:flex-row [[data-tool-rail=bottom]_&]:rounded-md [[data-tool-rail=bottom]_&]:border [[data-tool-rail=bottom]_&]:border-whx-border ${deskLabelsVisible && side === 'left' && labelsExpanded ? 'min-[901px]:!w-[224px] min-[901px]:!basis-[224px] min-[901px]:!items-stretch min-[901px]:!px-3 min-[901px]:!py-5' : ''} ${side === 'left' ? '[[data-tool-rail=bottom]_&]:left-2' : '[[data-tool-rail=bottom]_&]:right-2'}`} data-navigation-collapsed={named && navigation.collapsed} aria-label={side === 'left' ? uiText("Ferramentas do workspace") : uiText("Ferramentas laterais direitas")} onKeyDown={navigateTools} onDragEnter={allowDrop} onDragOver={allowDrop} onDrop={(event) => drop(event)}>
    <nav className="workspace-rail-primary flex w-full flex-1 flex-col items-center !min-h-0 !gap-1 !overflow-y-auto !overflow-x-hidden [scrollbar-width:thin] [[data-tool-rail=bottom]_&]:!w-auto [[data-tool-rail=bottom]_&]:!flex-row [[data-tool-rail=bottom]_&]:!overflow-x-auto" aria-label={side === 'left' ? uiText("Navegação do projeto") : uiText("Ferramentas auxiliares")}>
      {named && <div className="flex w-full shrink-0 items-center justify-between pb-3 pt-1">
        {labelsExpanded && <span className="hidden px-3 text-whx-caption font-semibold uppercase tracking-[0.12em] text-[var(--theme-navigation-muted)] min-[901px]:block">{uiText('Projeto')}</span>}
        <button type="button" aria-label={navigation.collapsed ? 'Expand navigation' : 'Collapse navigation'} title={navigation.collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!navigation.collapsed} onClick={navigation.toggle} className={`!mx-auto !grid !size-8 !shrink-0 !place-items-center !rounded-lg !border-0 !bg-transparent !p-0 !text-[var(--theme-navigation-muted)] hover:!bg-[var(--theme-navigation-hover)] ${iconPress} focus-visible:!outline-whx-focus ${labelsExpanded ? 'min-[901px]:!mr-0' : ''}`}><Icon name={navigation.collapsed ? 'chevron-right' : 'collapse'} size={18}/></button>
      </div>}
      {named && onWorkspaceMode && <button type="button" data-workspace-mode="agent" aria-label={uiText('Chat assistente')} aria-pressed={workspaceMode === 'agent'} onClick={() => onWorkspaceMode('agent')} className={`relative !mx-auto !grid !size-9 !shrink-0 !place-items-center !rounded-lg !border-0 !p-0 !shadow-none ${iconPress} focus-visible:!outline-whx-focus ${labelsExpanded ? 'min-[901px]:!h-11 min-[901px]:!w-full min-[901px]:!grid-cols-[20px_minmax(0,1fr)] min-[901px]:!justify-items-start min-[901px]:!gap-3 min-[901px]:!px-3' : ''} ${workspaceMode === 'agent' ? '!bg-whx-accent-soft !text-whx-text' : '!bg-transparent !text-[var(--theme-navigation-text)] hover:!bg-[var(--theme-navigation-hover)]'}`}><Icon name="conversation" size={21}/><span className={`hidden text-whx-body ${labelsExpanded ? 'min-[901px]:block' : ''}`}>{uiText('Chat assistente')}</span><AssistantActivityMark/></button>}
      {groups.map((group, index) => <div key={`${group.group}-${index}`} role="group" aria-label={uiText(GROUPS[group.group])} className={`flex w-full shrink-0 flex-col gap-1 py-0 [[data-tool-rail=bottom]_&]:flex-row [[data-tool-rail=bottom]_&]:px-1 [[data-tool-rail=bottom]_&]:py-0 ${index && !named ? 'mt-2 border-t border-whx-border-soft pt-3 [[data-tool-rail=bottom]_&]:ml-2 [[data-tool-rail=bottom]_&]:mt-0 [[data-tool-rail=bottom]_&]:border-l [[data-tool-rail=bottom]_&]:border-t-0 [[data-tool-rail=bottom]_&]:pl-3 [[data-tool-rail=bottom]_&]:pt-0' : ''}`}>{group.tools.map((tool) => renderTool(tool, false))}</div>)}
      {(advanced.length > 0 || named && onMoveTool) && <AdvancedToolMenu onDrop={event => drop(event, undefined, false, 'more')} onDragOver={allowDrop} compact={!labelsExpanded} active={advanced.some(tool => tool === drawer)}>{advanced.map((tool) => renderTool(tool, false))}</AdvancedToolMenu>}
    </nav>
    <div className={`workspace-rail-pinned mt-auto flex w-full shrink-0 flex-col items-stretch gap-1.5 border-t border-whx-border-soft pt-2 [[data-tool-rail=bottom]_&]:ml-2 [[data-tool-rail=bottom]_&]:mt-0 [[data-tool-rail=bottom]_&]:w-auto [[data-tool-rail=bottom]_&]:flex-row [[data-tool-rail=bottom]_&]:border-l [[data-tool-rail=bottom]_&]:border-t-0 [[data-tool-rail=bottom]_&]:pl-2 [[data-tool-rail=bottom]_&]:pt-0 ${pinnedTools.length ? 'has-tools' : ''}`} aria-label={uiText("Ferramentas fixadas no canto inferior")} title={uiText("Arraste um ícone para aqui para o fixar no canto inferior")} onDragEnter={allowDrop} onDragOver={allowDrop} onDrop={(event) => drop(event, undefined, true)}>
      {pinned.map((tool) => renderTool(tool, true))}
      {named && onSettings && <button type="button" aria-label={uiText('Configurações')} title={uiText('Configurações')} onClick={onSettings} className={`!flex !h-11 !w-full !shrink-0 !items-center !justify-center !gap-3 !rounded-lg !border-0 !bg-transparent !px-3 !text-[var(--theme-navigation-text)] !shadow-none hover:!bg-[var(--theme-navigation-hover)] ${iconPress} focus-visible:!outline-whx-focus ${labelsExpanded ? 'min-[901px]:!justify-start' : ''}`}><Icon name="settings-gear" size={21}/><span className={`hidden text-whx-body ${labelsExpanded ? 'min-[901px]:inline' : ''}`}>{uiText('Configurações')}</span></button>}
    </div>
  </aside>
}
