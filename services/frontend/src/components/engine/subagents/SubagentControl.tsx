import { useCallback, useState } from 'react'
import type { CliEngine } from '../../../lib/engine'
import { ControlPopover } from '../../presentation/workbench'
import { AgentList } from './AgentList'
import { TranscriptDialog } from './TranscriptDialog'
import { useSubagents } from './useSubagents'
import { splitSubagents, useDismissedSubagents } from './visibility'

export function SubagentControl({ engine, accountId = 'default', sessionId }: { engine: CliEngine; accountId?: string; sessionId?: string }) {
  const [open, setOpen] = useState(false), [selected, setSelected] = useState(''), [showHidden, setShowHidden] = useState(false)
  const { dismissed, dismiss: dismissAgents, restore } = useDismissedSubagents(sessionId)
  const monitor = useSubagents({ engine, accountId, sessionId, expanded: open || Boolean(selected), agentId: selected || undefined })
  const close = useCallback(() => setSelected(''), [])
  const agents = monitor.data?.agents || []
  const { visible, hidden } = splitSubagents(agents, dismissed)
  const shown = showHidden ? [...visible, ...hidden] : visible
  const working = agents.filter((agent) => agent.state === 'working').length
  const label = monitor.data && !monitor.error ? `${working}` : '—'
  return <div className="inline-flex shrink-0 items-center">
    <ControlPopover label="Subagentes da sessão" description="Acompanhe as tarefas delegadas e os transcripts nativos de cada agente." icon="agent"
      triggerLabel={`Subagentes: ${monitor.data && !monitor.error ? `${working} a trabalhar` : 'a aguardar estado'}`} triggerAdornment={<span className={`min-w-3 text-whx-caption font-medium tabular-nums ${working ? 'text-whx-accent' : 'text-whx-faint'}`}>{label}</span>}
      open={open} onOpenChange={setOpen} alignment="end">
      {(dismiss) => <>
        <div className="flex items-center justify-between text-whx-caption text-whx-faint"><span>{visible.length} agentes · {working} a trabalhar{hidden.length ? ` · ${hidden.length} ocultos` : ''}</span><span>Atualização automática</span></div>
        {(hidden.length > 0 || visible.some((a) => a.state !== 'working' && a.state !== 'unknown')) && <div className="flex items-center gap-3 text-whx-caption">
          {visible.some((a) => a.state === 'completed' || a.state === 'stopped' || a.state === 'failed') && <button type="button" className="border-0 bg-transparent p-0 text-whx-accent hover:underline" onClick={() => dismissAgents(visible.filter((a) => a.state === 'completed' || a.state === 'stopped' || a.state === 'failed').map((a) => a.id))}>Limpar terminados</button>}
          {hidden.length > 0 && <button type="button" className="border-0 bg-transparent p-0 text-whx-soft hover:underline" aria-pressed={showHidden} onClick={() => setShowHidden((v) => !v)}>{showHidden ? 'Esconder ocultos' : `Mostrar ocultos (${hidden.length})`}</button>}
          {dismissed.size > 0 && <button type="button" className="border-0 bg-transparent p-0 text-whx-faint hover:underline" onClick={restore}>Repor limpos</button>}
        </div>}
        {!monitor.available ? <p className="!m-0 text-whx-label text-whx-faint">Atualize e reinicie o Wharnex Desktop para acompanhar subagentes.</p>
          : monitor.waiting ? <p className="!m-0 text-whx-label text-whx-faint">Aguarde a CLI identificar a sessão nativa.</p>
          : !monitor.data && !monitor.error ? <p role="status" className="!m-0 text-whx-label text-whx-faint">A ler subagentes…</p>
          : !agents.length && !monitor.error ? <p className="!m-0 text-whx-label text-whx-faint">Esta sessão ainda não tem subagentes registados.</p>
          : !shown.length && !monitor.error ? <p className="!m-0 text-whx-label text-whx-faint">Nenhum subagente a trabalhar; os terminados estão ocultos.</p> : null}
        {monitor.error && <p role="status" className="!m-0 text-whx-caption text-whx-warning">{monitor.error}</p>}
        <AgentList agents={shown} onSelect={(id) => { dismiss(); setSelected(id) }}/>
        {monitor.data?.truncated && <p className="!m-0 text-whx-caption text-whx-warning">Lista limitada aos registos disponíveis mais recentes.</p>}
      </>}
    </ControlPopover>
    {selected && <TranscriptDialog agents={agents} selected={selected} snapshot={monitor.data} error={monitor.error} onSelect={setSelected} onClose={close}/>}
  </div>
}
