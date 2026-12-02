import { useCallback, useState } from 'react'
import type { CliEngine } from '../../../lib/engine'
import { ControlPopover } from '../../presentation/workbench'
import { AgentList } from './AgentList'
import { TranscriptDialog } from './TranscriptDialog'
import { useSubagents } from './useSubagents'

export function SubagentControl({ engine, accountId = 'default', sessionId }: { engine: CliEngine; accountId?: string; sessionId?: string }) {
  const [open, setOpen] = useState(false), [selected, setSelected] = useState('')
  const monitor = useSubagents({ engine, accountId, sessionId, expanded: open || Boolean(selected), agentId: selected || undefined })
  const close = useCallback(() => setSelected(''), [])
  const agents = monitor.data?.agents || []
  const working = agents.filter((agent) => agent.state === 'working').length
  const label = monitor.data && !monitor.error ? `${working}` : '—'
  return <div className="inline-flex shrink-0 items-center">
    <ControlPopover label="Subagentes da sessão" description="Acompanhe as tarefas delegadas e os transcripts nativos de cada agente." icon="agent"
      triggerLabel={`Subagentes: ${monitor.data && !monitor.error ? `${working} a trabalhar` : 'a aguardar estado'}`} triggerAdornment={<span className={`min-w-3 text-whx-caption font-medium tabular-nums ${working ? 'text-whx-accent' : 'text-whx-faint'}`}>{label}</span>}
      open={open} onOpenChange={setOpen} alignment="end">
      {(dismiss) => <>
        <div className="flex items-center justify-between text-whx-caption text-whx-faint"><span>{agents.length} agentes · {working} a trabalhar</span><span>Atualização automática</span></div>
        {!monitor.available ? <p className="!m-0 text-whx-label text-whx-faint">Atualize e reinicie o Wharnex Desktop para acompanhar subagentes.</p>
          : monitor.waiting ? <p className="!m-0 text-whx-label text-whx-faint">Aguarde a CLI identificar a sessão nativa.</p>
          : !monitor.data && !monitor.error ? <p role="status" className="!m-0 text-whx-label text-whx-faint">A ler subagentes…</p>
          : !agents.length && !monitor.error ? <p className="!m-0 text-whx-label text-whx-faint">Esta sessão ainda não tem subagentes registados.</p> : null}
        {monitor.error && <p role="status" className="!m-0 text-whx-caption text-whx-warning">{monitor.error}</p>}
        <AgentList agents={agents} onSelect={(id) => { dismiss(); setSelected(id) }}/>
        {monitor.data?.truncated && <p className="!m-0 text-whx-caption text-whx-warning">Lista limitada aos registos disponíveis mais recentes.</p>}
      </>}
    </ControlPopover>
    {selected && <TranscriptDialog agents={agents} selected={selected} snapshot={monitor.data} error={monitor.error} onSelect={setSelected} onClose={close}/>}
  </div>
}
