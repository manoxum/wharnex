import { useState } from 'react'
import { ToolSearch } from '../../../presentation/tools'
import { Icon } from '../../../presentation/chrome/Icon'
import { EmptyState, StatusBadge } from '../../../presentation/workbench'
import { memoryLabel } from '../presentation'
import { foreignProject, agentDisplayState, statusLabel, projectLabel } from './runtimeModel'

export function AgentRoster({ agents, selectedId, projectPath, onSelect }: {
  agents: DesktopAgentRuntimeAgent[]; selectedId: string; projectPath: string; onSelect: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const visible = agents.filter((agent) => `${agent.label} ${agent.role} ${statusLabel(agent, Boolean(foreignProject(agent, projectPath)))}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className="flex min-h-0 min-w-0 flex-col border-b border-whx-border-soft bg-whx-side @min-[650px]:border-b-0 @min-[650px]:border-r">
    <div className="shrink-0 p-3"><ToolSearch label="Pesquisar agentes" value={query} onChange={setQuery}/></div>
    <div className="min-h-0 flex-1 overflow-y-auto" role="list" aria-label="Instâncias de agentes">
      {(['supervisor', 'worker'] as const).map((role) => <div key={role} className="agent-runtime-list">
        <div className="sticky top-0 flex items-center justify-between border-y border-whx-border-soft bg-whx-side px-3 py-2 text-whx-caption font-semibold uppercase tracking-wide text-whx-faint"><span>{role === 'supervisor' ? 'Supervisores' : 'Workers'}</span><span className="font-mono">{visible.filter((agent) => agent.role === role).length}</span></div>
        {visible.filter((agent) => agent.role === role).map((agent) => {
          const foreign = foreignProject(agent, projectPath)
          const state = agentDisplayState(agent, Boolean(foreign))
          const tone = state.key === 'error' ? 'danger' : ['working', 'listening', 'writing'].includes(state.key) ? 'running' : 'neutral'
          return <button type="button" role="listitem" key={agent.id} aria-current={selectedId === agent.id ? 'true' : undefined} onClick={() => onSelect(agent.id)} className={`state-${state.key}${foreign ? ' foreign-project' : ''} !grid !min-h-16 !w-full !gap-2 !rounded-none !border-0 !border-b !border-whx-border-soft !px-3 !py-3 !text-left !shadow-none focus-visible:!outline-whx-focus ${selectedId === agent.id ? 'active !bg-whx-selection !shadow-[inset_2px_0_var(--theme-tab-active)]' : '!bg-transparent hover:!bg-whx-hover'}`}>
            <span className="flex items-center justify-between gap-2"><strong className="inline-flex min-w-0 items-center gap-2 truncate text-whx-label font-semibold text-whx-text"><Icon name={role === 'supervisor' ? 'monitor' : 'agent'} size={15}/>{agent.label}</strong><span className="font-mono text-whx-caption text-whx-faint">{memoryLabel(agent.memory?.rss_bytes, agent.memory?.available)}</span></span>
            <span className="flex flex-wrap items-center gap-1.5"><StatusBadge tone={tone}>{`${role === 'supervisor' ? 'Supervisor' : 'Worker'} · ${statusLabel(agent, Boolean(foreign))}`}</StatusBadge>{!foreign && agent.keep_flowing_active && <span className="text-whx-caption text-whx-faint">Keep flowing</span>}</span>
            {foreign && <span className="truncate text-whx-caption text-whx-warning" title={`Ocupado com uma tarefa do projeto ${foreign}`}>Outro projeto · {projectLabel(foreign)}</span>}
          </button>
        })}
      </div>)}
      {!visible.length && <EmptyState compact icon="search" title="Nenhum agente encontrado"/>}
    </div>
  </div>
}
