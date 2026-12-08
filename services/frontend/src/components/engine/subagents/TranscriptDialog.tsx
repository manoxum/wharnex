import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { NativeSubagent, NativeSubagentSnapshot } from '../../../lib/engine/subagents'
import { Button, IconButton, usePopoverOwner } from '../../presentation/workbench'
import { AgentList } from './AgentList'
import { stateLabels } from './states'
import { TerminalTranscript } from './TerminalTranscript'

const roles = { user: 'Tarefa', assistant: 'Agente', tool_call: 'Ferramenta', tool_result: 'Resultado' }
export function TranscriptDialog({ agents, selected, snapshot, error, onSelect, onClose }: {
  agents: NativeSubagent[]; selected: string; snapshot?: NativeSubagentSnapshot; error?: string; onSelect: (id: string) => void; onClose: () => void
}) {
  const root = useRef<HTMLElement>(null), viewport = useRef<HTMLDivElement>(null), follow = useRef(true)
  const [following, setFollowing] = useState(true)
  const [terminal, setTerminal] = useState(false)
  const title = useId()
  const owner = usePopoverOwner()
  const agent = agents.find((item) => item.id === selected)
  const transcript = snapshot?.transcript?.agentId === selected ? snapshot.transcript : undefined
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    root.current?.focus()
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose() }
      if (event.key === 'Tab') {
        const controls = [...root.current!.querySelectorAll<HTMLElement>('button:not(:disabled),[tabindex="0"]')]
        const index = controls.indexOf(document.activeElement as HTMLElement)
        event.preventDefault(); controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus()
      }
    }
    document.addEventListener('keydown', keyboard, true)
    return () => { document.removeEventListener('keydown', keyboard, true); if (previous?.isConnected) previous.focus() }
  }, [onClose])
  useEffect(() => { follow.current = true; setFollowing(true) }, [selected])
  useEffect(() => { if (follow.current && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight }, [transcript])
  return createPortal(<div data-popover-owner={owner || undefined} className="fixed inset-0 z-[10060] grid place-items-center bg-[var(--theme-overlay)] p-4 backdrop-blur-sm">
    <section ref={root} role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1}
      className="flex h-[min(720px,85vh)] w-[min(980px,calc(100vw-32px))] min-w-0 flex-col overflow-hidden rounded-2xl border border-whx-border-soft bg-whx-surface text-whx-text shadow-[0_20px_70px_var(--theme-shadow)] outline-none">
      <header className="flex shrink-0 items-center gap-3 border-b border-whx-border-soft px-5 py-3">
        <div className="min-w-0 flex-1"><h2 id={title} className="!m-0 truncate !text-whx-heading !font-semibold">{agent?.name || 'Transcript do subagente'}</h2>
          <p className="!m-0 mt-1 text-whx-caption text-whx-faint">{agent ? stateLabels[agent.state] : 'A atualizar'} · Registo nativo · Apenas leitura</p></div>
        <IconButton label="Fechar acompanhamento" icon="close" onClick={onClose}/>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="w-56 shrink-0 overflow-y-auto border-r border-whx-border-soft p-2 max-[640px]:w-36"><AgentList agents={agents} selected={selected} onSelect={onSelect}/></aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-whx-border-soft px-4 py-2 text-whx-caption text-whx-faint">
            <span>{error ? 'Atualização indisponível' : transcript ? `${transcript.messages.length} entradas` : 'A carregar transcript…'}</span>
            <div className="flex items-center gap-2">
            <Button icon="terminal" tone={terminal ? 'quiet' : 'neutral'} aria-pressed={terminal} title="Mostra o agente como num terminal e acompanha em direto" onClick={() => { setTerminal((value) => !value); follow.current = true; setFollowing(true) }}>Modo terminal</Button>
            <Button icon="arrow-down" tone={following ? 'quiet' : 'neutral'} onClick={() => { follow.current = true; setFollowing(true); if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight }}>Seguir em direto</Button>
            </div>
          </div>
          {error && <p role="status" className="!m-0 px-4 py-2 text-whx-caption text-whx-warning">{error}</p>}
          <div ref={viewport} role="log" aria-label="Transcript do subagente" aria-live="off" tabIndex={0}
            onScroll={() => { const node = viewport.current; if (node) { follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48; setFollowing(follow.current) } }}
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3 ${terminal ? 'bg-black/40' : 'bg-whx-bg'}`}>
            {transcript?.truncated && <p className="text-whx-caption text-whx-warning">A mostrar a parte recente do transcript; entradas mais antigas foram omitidas.</p>}
            {transcript && !transcript.messages.length && <p className="text-whx-label text-whx-faint">Este agente ainda não gravou mensagens visíveis.</p>}
            {terminal && transcript?.messages.length ? <TerminalTranscript messages={transcript.messages}/> : null}
            {!terminal && transcript?.messages.map((message, index) => <article key={`${selected}:${index}`} className="border-b border-whx-border-soft/50 py-3 last:border-0">
              <header className="mb-2 flex items-center gap-2 text-whx-caption text-whx-faint"><strong className="font-medium text-whx-soft">{roles[message.role]}</strong>{message.tool && <span>{message.tool}</span>}{message.at && <time className="ml-auto">{Number.isNaN(Date.parse(message.at)) ? '' : new Date(message.at).toLocaleTimeString()}</time>}</header>
              {message.role.startsWith('tool_') ? <details><summary className="cursor-pointer text-whx-caption text-whx-soft">Ver {message.role === 'tool_call' ? 'chamada' : 'resultado'}</summary><pre className="!m-0 mt-2 whitespace-pre-wrap break-words font-mono text-whx-label leading-relaxed">{message.text}</pre></details>
                : <p className="!m-0 whitespace-pre-wrap break-words text-whx-body leading-relaxed">{message.text}</p>}
            </article>)}
          </div>
        </div>
      </div>
    </section>
  </div>, document.body)
}
