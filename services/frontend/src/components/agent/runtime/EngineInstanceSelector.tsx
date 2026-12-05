import { supervisorInstanceLabel } from '../../../lib/agent/runtime/engineInstanceLabel'
import { Select } from '../../presentation/workbench'

type Props = {
  supervisorId?: string
  followedAgentId: string
  followedWorker?: DesktopAgentRuntimeAgent
  workers: DesktopAgentRuntimeAgent[]
  onSelect: (agentId: string) => void
}

export function EngineInstanceSelector({ supervisorId, followedAgentId, followedWorker, workers, onSelect }: Props) {
  return <label className="flex min-w-0 items-center gap-2 text-whx-caption text-whx-faint" title="Escolher a instância mostrada no Engine">
    <span>Instância</span>
    <Select className="!min-h-8 !max-w-40 !px-2 !py-1" aria-label="Instância do Engine" value={followedAgentId} onChange={(event) => onSelect(event.target.value)}>
      <option value="">{supervisorInstanceLabel(supervisorId)}</option>
      {followedAgentId && !followedWorker && <option value={followedAgentId}>{followedAgentId.replace('worker-', 'Worker ')}</option>}
      {workers.map((agent) => <option key={agent.id} value={agent.id}>{agent.label}</option>)}
    </Select>
  </label>
}
