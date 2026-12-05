import { ToolMetrics } from '../../../presentation/tools'
import { durationLabel, memoryLabel, short, timeLabel } from '../presentation'

export function RuntimeHealthPanel({ runtime }: { runtime: DesktopAgentRuntimeState }) {
  return <div className="min-h-0 flex-1 overflow-y-auto" role="tabpanel">
      <p className="!m-0 border-b border-whx-border-soft bg-whx-side px-4 py-3 !text-whx-label !leading-relaxed !text-whx-faint">Os agentes são partilhados por todos os projetos abertos, mas só executam tarefas de projetos abertos nalguma janela.</p>
      <ToolMetrics className="agent-runtime-memory-summary" label="Consumo de RAM do runtime" items={[
        { label: 'Total Workers', value: memoryLabel(runtime.memory?.total_workers_bytes, runtime.memory?.available) },
        { label: 'Total Supervisores', value: memoryLabel(runtime.memory?.total_supervisors_bytes, runtime.memory?.available) },
        { label: 'Total Agent', value: memoryLabel(runtime.memory?.total_agents_bytes, runtime.memory?.available) },
        { label: 'Desktop', value: memoryLabel(runtime.memory?.desktop_bytes, runtime.memory?.available) },
        { label: 'Total', value: memoryLabel(runtime.memory?.total_bytes, runtime.memory?.available) },
      ]}/>
      <div className="grid gap-3 p-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-whx-border-soft bg-whx-surface p-4 text-whx-label [&>div]:grid [&>div]:gap-1 [&_strong]:font-semibold [&_small]:text-whx-caption [&_small]:text-whx-faint [&>span]:min-w-0 [&>span]:break-words [&>span]:text-whx-faint"><div><strong>Scheduler</strong><small>{runtime.scheduler?.backend_reachable ? (runtime.scheduler.running ? 'Online' : 'Parado') : 'Backend indisponível'}</small></div><span title={runtime.scheduler?.last_error || ''}>{runtime.scheduler?.last_error ? short(runtime.scheduler.last_error) : timeLabel(runtime.scheduler?.last_refresh_at)}</span></div>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-whx-border-soft bg-whx-surface p-4 text-whx-label [&>div]:grid [&>div]:gap-1 [&_strong]:font-semibold [&_small]:text-whx-caption [&_small]:text-whx-faint [&>span]:min-w-0 [&>span]:break-words [&>span]:text-whx-faint"><div><strong>Rate limit {runtime.provider?.provider || 'chatgpt'}</strong><small>{runtime.provider?.paused ? 'Workers suspensos' : 'Workers ativos'}</small></div><div className="min-w-0 break-words text-whx-warning"><span title={runtime.provider?.reason || ''}>{runtime.provider?.paused ? short(runtime.provider.reason, 'Suspensão de Workers ativa') : 'Sem bloqueio por rate limit'}</span></div></div>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-whx-border-soft bg-whx-surface p-4 text-whx-label [&>div]:grid [&>div]:gap-1 [&_strong]:font-semibold [&_small]:text-whx-caption [&_small]:text-whx-faint [&>span]:min-w-0 [&>span]:break-words [&>span]:text-whx-faint"><div><strong>Pacing</strong><small>{runtime.provider?.valid_sample_count || 0} bundles válidos medidos</small></div><span>espera {durationLabel(runtime.provider?.initial_wait_ms)} · média {durationLabel(runtime.provider?.average_processing_ms)} · 429 L{runtime.provider?.rate_limit_level || 0}</span></div>
        {/* Only work still in the queue. A settled task has left it, and its
            lifetime tally described past throughput while saying nothing about
            what is waiting now. */}
        <div className="agent-runtime-queue flex flex-wrap gap-2 text-whx-label text-whx-soft [&>span]:rounded-md [&>span]:bg-whx-side [&>span]:px-3 [&>span]:py-2 [&_b]:font-mono">{Object.entries(runtime.queue?.counts || {}).filter(([, count]) => count > 0).map(([state, count]) => <span key={state}><b>{count}</b> {state}</span>)}</div>
        {/* Backlog is only the work a worker could actually claim now. A task
            deferred behind not_before (every bundle-retention cleanup is
            deferred for days by design) is waiting on a clock, not on a worker,
            so it is reported as "agendadas" and never ages the backlog. Work
            protected by provider/account/conversation guards is also not
            claimable merely because another Worker is idle. */}
        <div className="agent-runtime-queue flex flex-wrap gap-2 text-whx-label text-whx-soft [&>span]:rounded-md [&>span]:bg-whx-side [&>span]:px-3 [&>span]:py-2 [&_b]:font-mono"><span><b>{runtime.queue?.due || 0}</b> por executar</span><span><b>{runtime.queue?.scheduled || 0}</b> agendadas</span>{(runtime.queue?.guarded || 0) > 0 && <span><b>{runtime.queue.guarded}</b> aguardam liberação</span>}{(runtime.queue?.blocked || 0) > 0 && <span><b>{runtime.queue.blocked}</b> sem tentativas</span>}</div>
        <div className="grid gap-2 border-t border-whx-border-soft pt-3 text-whx-caption text-whx-faint"><span>Mais antiga por executar: {timeLabel(runtime.queue?.oldest_due_created_at)}</span><span>Próxima agendada: {timeLabel(runtime.queue?.next_not_before)}</span></div>
      </div>
      </div>
}
