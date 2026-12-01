import { useEffect, useState } from 'react'
import { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import { ConfirmationDialog } from '../../presentation/dialogs'
import { runningTerminalProcesses, terminateTerminalProcesses, type TerminalRuntimeRecord } from '../../terminal/runtime/terminalRuntime'

type CloseAction = 'background' | 'close-window' | 'close-all' | 'cancel'
type ClosePrompt = { projectPath: string; projectName: string; hasProject: boolean }

export function DesktopCloseDialogHost({ terminals = [] }: { terminals?: TerminalRuntimeRecord[] }) {
  const [prompt, setPrompt] = useState<ClosePrompt>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [terminate, setTerminate] = useState(false)

  useEffect(() => {
    const windows = desktopBridge()?.windows
    if (!windows?.onCloseConfirmation) return
    return windows.onCloseConfirmation((next) => {
      setPrompt(next)
      setBusy(false)
      setError('')
      setTerminate(false)
      // Tell the main process the modal is up, so it stands down its native
      // fallback prompt instead of racing the decision being read here.
      void windows.acknowledgeClose?.()
    })
  }, [])


  async function resolve(action: CloseAction) {
    const windows = desktopBridge()?.windows
    if (!windows?.resolveClose) return
    setBusy(true); setError('')
    try {
      const result = await windows.resolveClose(action)
      if (result.ok || result.reason === 'not-pending') { setPrompt(undefined); setTerminate(false) }
      else setError('A decisão já não está pendente. Tente fechar a janela novamente.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação de fechamento.')
    } finally { setBusy(false) }
  }

  // One decision, one modal. Terminal processes live in the durable terminal daemon and come back on reopen,
  // so they only end when the operator ticks the box in this same dialog; "background" never ends them.
  async function choose(action: CloseAction) {
    if (busy) return
    const running = runningTerminalProcesses(terminals)
    if (terminate && running.length && (action === 'close-window' || action === 'close-all')) {
      setBusy(true); setError('')
      try { await terminateTerminalProcesses(terminals) } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Não foi possível encerrar os processos dos terminais.')
        setBusy(false)
        return
      }
      setBusy(false)
    }
    await resolve(action)
  }

  if (!prompt) return null
  const subject = prompt.hasProject ? prompt.projectName : 'esta janela'
  const running = runningTerminalProcesses(terminals)
  return <ConfirmationDialog title={`O que deseja fazer com ${subject}?`} description="Escolha como o Wharnex deve continuar. O seu trabalho permanece protegido em qualquer opção abaixo." icon="workspace" busy={busy} error={error} onCancel={() => { void choose('cancel') }} actions={[
    { label: 'Continuar em background', description: 'Mantém projetos e agentes ativos no ícone da área de notificação.', icon: 'minus', run: () => { void choose('background') } },
    { label: 'Fechar esta janela', description: prompt.hasProject ? 'Fecha a janela e liberta todos os projetos vinculados a ela.' : 'Fecha somente esta janela do Wharnex.', icon: 'workspace', run: () => { void choose('close-window') } },
    { label: 'Guardar sessão e sair', description: 'Guarda a sessão recuperável e encerra todos os projetos do Desktop.', icon: 'archive', tone: 'danger', run: () => { void choose('close-all') } },
  ]}>
    {running.length > 0 && <label className="mt-3 flex cursor-pointer items-start gap-2 text-whx-label text-whx-soft">
      <input type="checkbox" className="mt-0.5" checked={terminate} disabled={busy} onChange={(event) => setTerminate(event.target.checked)}/>
      <span>{running.length === 1 ? 'Há 1 processo em execução num terminal.' : `Há ${running.length} processos em execução nos terminais.`} Encerrar também ao fechar? Se não, continuam a correr e voltam ao reabrir o Wharnex.</span>
    </label>}
  </ConfirmationDialog>
}
