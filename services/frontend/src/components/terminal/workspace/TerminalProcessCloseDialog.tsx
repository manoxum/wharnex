import { useState } from 'react'
import { ConfirmationDialog, CloseDecisionChoices } from '../../presentation/dialogs'
type Props = { count: number; subject: string; busy?: boolean; error?: string; onKeep: () => void; onTerminate: () => void; onCancel: () => void }
const choices = [
  { id: 'keep', label: 'Manter em background', detail: 'Continuam ativos ao reabrir o projeto.', icon: 'archive' },
  { id: 'terminate', label: 'Encerrar processos de terminal', detail: 'Termina os processos antes de fechar.', icon: 'close' },
] as const
export function TerminalProcessCloseDialog({ count, subject, busy = false, error = '', onKeep, onTerminate, onCancel }: Props) {
  const [choice, setChoice] = useState<'keep' | 'terminate'>('keep')
  return <ConfirmationDialog compact title={`Há ${count} processo${count === 1 ? '' : 's'} em execução`} description={`Ao fechar ${subject}:`} icon="terminal" busy={busy} error={error} onCancel={onCancel} actions={[
    { label: 'Cancel', run: onCancel },
    { label: choices.find(item => item.id === choice)!.label, tone: choice === 'terminate' ? 'danger' : 'primary', run: choice === 'terminate' ? onTerminate : onKeep },
  ]}>
    <CloseDecisionChoices label="Processos ao fechar" value={choice} choices={choices} busy={busy} onChange={setChoice}/>
  </ConfirmationDialog>
}
