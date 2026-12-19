import type { WorkScope } from '../../../lib/engine/work'
import { useCliWork } from '../../../lib/engine/work'
import { ControlPopover } from '../../presentation/workbench'
import { Icon } from '../../presentation/chrome/Icon'
import { useSubagents } from '../subagents/useSubagents'
import { stateLabels } from '../subagents/states'
const labels = { pending: 'Pendente', in_progress: 'A executar', completed: 'Concluída', cancelled: 'Cancelada' }
export function CliTaskControl({ scope, sessionId }: { scope: WorkScope; sessionId?: string }) {
  const work = useCliWork(scope)
  const monitor = useSubagents({ engine: scope.engine, accountId: scope.accountId || 'default', sessionId, expanded: false })
  const agents = (monitor.data?.agents || []).filter((agent) => agent.state === 'working')
  const completed = work.tasks.filter((task) => task.status === 'completed').length
  const pending = work.tasks.some((task) => task.status === 'pending' || task.status === 'in_progress')
  return <div className="inline-flex shrink-0 items-center"><ControlPopover label="Tarefas da CLI" icon="plan" alignment="end"
    description="Lista de tarefas atualizada pelo engine durante este ciclo de trabalho." triggerLabel={`Tarefas da CLI: ${completed} de ${work.tasks.length} concluídas`}
    triggerAdornment={<span className="text-whx-caption tabular-nums text-whx-faint">{completed}/{work.tasks.length}</span>}>
    <div className="grid gap-2">
      {work.error && <p role="status" className="!m-0 text-whx-caption text-whx-warning">{work.error}</p>}
      {!work.tasks.length && !agents.length && <p className="!m-0 text-whx-label text-whx-faint">{work.state === 'working' ? 'A aguardar a lista de tarefas da CLI. A instrução de acompanhamento foi enviada ao engine.' : 'Sem tarefas neste ciclo.'}</p>}
      {work.state === 'idle' && work.native?.completed && pending && <p role="status" className="!m-0 text-whx-caption text-whx-warning">A CLI terminou a resposta mas deixou tarefas por concluir.</p>}
      <ol className="!m-0 grid list-none gap-1 !p-0">{work.tasks.map((task) => <li key={task.id} className="flex items-start gap-2 rounded-lg bg-whx-bg p-2.5">
        <span className={`mt-0.5 shrink-0 ${task.status === 'completed' ? 'text-whx-success' : task.status === 'in_progress' ? 'text-whx-accent' : 'text-whx-faint'}`}><Icon name={task.status === 'completed' ? 'check' : task.status === 'in_progress' ? 'activity' : 'list'} size={14}/></span>
        <span className="grid min-w-0 gap-1"><strong className={`break-words text-whx-label font-medium ${task.status === 'completed' ? 'text-whx-faint line-through' : 'text-whx-text'}`}>{task.title}</strong><small className="text-whx-caption text-whx-faint">{labels[task.status]}</small></span>
      </li>)}</ol>
      {agents.length > 0 && <div className="grid gap-1" role="group" aria-label="Tarefas dos subagentes">
        <small className="text-whx-caption text-whx-faint">Subagentes em execução ({agents.length})</small>
        <ol className="!m-0 grid list-none gap-1 !p-0">{agents.map((agent) => <li key={agent.id} className="flex items-start gap-2 rounded-lg bg-whx-bg p-2.5">
          <span className="mt-0.5 shrink-0 text-whx-accent"><Icon name="activity" size={14}/></span>
          <span className="grid min-w-0 gap-1"><strong className="break-words text-whx-label font-medium text-whx-text">{agent.name}</strong><small className="text-whx-caption text-whx-faint">{stateLabels[agent.state]}{agent.kind ? ` · ${agent.kind}` : ''}</small></span>
        </li>)}</ol>
      </div>}
    </div>
  </ControlPopover></div>
}
