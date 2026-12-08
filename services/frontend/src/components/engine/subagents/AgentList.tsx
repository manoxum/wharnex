import type { NativeSubagent, NativeAgentState } from '../../../lib/engine/subagents'
import { stateLabels } from './states'
import { Icon } from '../../presentation/chrome/Icon'
const tones: Record<NativeAgentState, string> = { working: 'text-whx-accent', completed: 'text-whx-success', stopped: 'text-whx-faint', failed: 'text-whx-danger', unknown: 'text-whx-warning' }
export function AgentList({ agents, selected, onSelect }: { agents: NativeSubagent[]; selected?: string; onSelect: (id: string) => void }) {
  return <div className="grid min-w-0 gap-1" role="list" aria-label="Subagentes da sessão">
    {agents.map((agent) => <div key={agent.id} role="listitem"><button type="button" aria-label={`Acompanhar ${agent.name}`} aria-pressed={selected === agent.id}
      onClick={() => onSelect(agent.id)} className={`flex w-full min-w-0 items-start gap-2.5 rounded-lg border-0 p-2.5 text-left transition-colors hover:bg-whx-hover focus-visible:outline-2 focus-visible:outline-whx-accent ${selected === agent.id ? 'bg-whx-accent/10' : 'bg-transparent'}`}>
      <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-whx-muted ${tones[agent.state]}`}><Icon name={agent.state === 'working' ? 'activity' : agent.state === 'completed' ? 'check' : 'agent'} size={15}/></span>
      <span className="grid min-w-0 flex-1 gap-1"><strong className="truncate text-whx-label font-medium text-whx-text">{agent.name}</strong>
        <span className={`text-whx-caption ${tones[agent.state]}`}>{stateLabels[agent.state]}{agent.kind ? ` · ${agent.kind}` : ''}</span>
        {(agent.model || agent.effort) && <span className="truncate text-whx-caption text-whx-soft" title="Modelo e esforço usados por este agente">{[agent.model, agent.effort].filter(Boolean).join(' · ')}</span>}
        <span className="truncate font-mono text-whx-caption text-whx-faint">{agent.depth > 1 ? `Nível ${agent.depth} · ` : ''}{agent.id.slice(0, 12)}</span>
      </span><Icon name="chevron-right" size={13}/>
    </button></div>)}
  </div>
}
