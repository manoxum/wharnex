import { useState, type RefObject } from 'react'
import type { CliEngine } from '../../../lib/engine'
import { Button, IconButton } from '../../presentation/workbench/controls'
import type { TerminalHumanHandle, TerminalHumanKey } from '../../terminal/interaction'

const keys: Array<[TerminalHumanKey, string, string]> = [
  ['up', '↑', 'Opção anterior'], ['down', '↓', 'Opção seguinte'], ['left', '←', 'Alternativa anterior'], ['right', '→', 'Alternativa seguinte'],
  ['previous', 'Shift+Tab', 'Campo anterior'], ['tab', 'Tab', 'Campo seguinte'], ['space', 'Espaço', 'Marcar opção'], ['enter', 'Enter', 'Enviar Enter à CLI'], ['escape', 'Esc', 'Enviar Escape à CLI'],
]

export function QuestionToolbar({ engine, open, connected, onOpen, onClose, terminal, fullscreen, onFullscreen, commandError }: {
  engine: CliEngine; open: boolean; connected: boolean; onOpen: () => void; onClose: () => void
  terminal: RefObject<TerminalHumanHandle | null>; fullscreen: boolean; onFullscreen?: () => void
  commandError?: string
}) {
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const send = async () => {
    if (!reply.trim() || sending || !connected) return
    setSending(true); setError('')
    try {
      if (await terminal.current?.reply(reply)) setReply('')
      else setError('A CLI perdeu o foco ou a ligação. A resposta foi preservada; verifique o terminal antes de reenviar.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Não foi possível enviar a resposta.') }
    finally { setSending(false) }
  }
  if (!open && !commandError) return null
  return <div className="flex shrink-0 flex-col gap-2 border-t border-whx-border-soft bg-whx-surface px-2 py-1.5 text-whx-label">
    <div className="flex flex-wrap items-center gap-2">
      <Button icon="list" disabled={!connected || sending} tone={open ? 'primary' : 'neutral'} onClick={onOpen}>
        {engine === 'codex' ? 'Reabrir perguntas' : 'Focar pergunta'}
      </Button>
      <span className="min-w-0 flex-1 text-whx-faint">{engine === 'codex' ? 'Shift+← abre as perguntas pendentes' : 'Escolha uma opção ou escreva diretamente na pergunta'}</span>
      {onFullscreen && <IconButton label={fullscreen ? 'Restaurar terminal' : 'Ampliar terminal'} icon="monitor" onClick={onFullscreen}/>}
      {open && <IconButton label="Recolher controlos de resposta" icon="close" onClick={onClose}/>}
    </div>
    {commandError && <p role="alert" className="text-whx-danger">{commandError}</p>}
    {open && <>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Teclas da pergunta na CLI">
        {keys.map(([key, label, title]) => <Button key={key} aria-label={title} title={title} className="!min-h-7 !px-2" disabled={!connected || sending}
          onClick={() => terminal.current?.key(key)}>{label}</Button>)}
      </div>
      <form className="flex min-w-0 items-end gap-2" aria-label="Responder diretamente à CLI" onSubmit={(event) => { event.preventDefault(); void send() }}>
        <textarea aria-label="Resposta à pergunta da CLI" placeholder="Escreva a resposta para a pergunta aberta no terminal…" rows={2}
          className="min-w-0 flex-1 resize-y rounded-md border border-whx-border bg-whx-bg px-2 py-1.5 text-whx-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-whx-accent"
          value={reply} disabled={!connected || sending} onChange={(event) => setReply(event.target.value)}/>
        <Button type="submit" icon="send" disabled={!connected || sending || !reply.trim()}>Responder</Button>
      </form>
      <small className="text-whx-faint">A resposta vai para o campo ativo da CLI. Use Enter para confirmar uma opção; Esc volta. O rascunho do chat é preservado.</small>
      {error && <p role="alert" className="text-whx-danger">{error}</p>}
    </>}
  </div>
}
