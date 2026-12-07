import { useEffect, useMemo, useState } from 'react'
import { loadUIPreferences, subscribeUIPreferences } from '../../../lib/workspace/preferences/uiPreferences'
import { translate as uiText } from '../../../lib/workspace/localization'
import { Icon } from '../../presentation/chrome/Icon'
import { IconButton } from '../../presentation/workbench'
import { ErrorDiagnosticCopy } from './ErrorDiagnosticCopy'
import { formatErrorDiagnostic } from './errorDiagnostic'

const actionClass = '!size-6 !min-h-6 !rounded-md [&>svg]:size-3.5'

export function ErrorToast({ open, message, shell = false, onDismiss, onShowInChat }: {
  open: boolean
  message?: string
  shell?: boolean
  onDismiss: () => void
  onShowInChat?: () => void
}) {
  const [enabled, setEnabled] = useState(() => loadUIPreferences().errorPopups)
  useEffect(() => subscribeUIPreferences(preferences => setEnabled(preferences.errorPopups)), [])

  const diagnostic = useMemo(() => open && enabled && message ? formatErrorDiagnostic(message) : '', [open, enabled, message])
  if (!open || !enabled) return null
  return <ErrorToastNotice key={diagnostic} diagnostic={diagnostic} shell={shell} onDismiss={onDismiss} onShowInChat={onShowInChat}/>
}

function ErrorToastNotice({ diagnostic, shell, onDismiss, onShowInChat }: {
  diagnostic: string
  shell: boolean
  onDismiss: () => void
  onShowInChat?: () => void
}) {
  const [feedback, setFeedback] = useState<'copied' | 'failed'>()
  const copyAvailable = import.meta.env.VITE_WHARNEX_DEVELOPMENT_MODE === 'true' && Boolean(diagnostic)
  const detail = diagnostic || uiText(onShowInChat ? 'Os detalhes foram adicionados ao chat.' : 'A operação não foi concluída.')

  return <aside className={`fixed right-3 z-[10050] grid w-[min(330px,calc(100vw-24px))] grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 rounded-lg border border-whx-border border-l-2 border-l-whx-danger bg-whx-elevated px-2.5 py-2 text-whx-text shadow-[0_8px_22px_var(--theme-shadow)] motion-safe:transition-opacity motion-safe:duration-150 motion-safe:starting:opacity-0 ${shell ? 'top-[4.5rem]' : 'top-3'}`}>
    <span aria-hidden="true" className="grid size-6 place-items-center rounded-md bg-whx-danger/10 text-whx-danger"><Icon name="alert" size={13}/></span>
    <div role="status" className="col-start-2 row-start-1 self-center">
      <strong className="block truncate text-whx-label leading-4 font-semibold">{uiText('Ocorreu um erro')}</strong>
      <p className="m-0 line-clamp-2 text-xs leading-snug break-words text-whx-soft">{detail}</p>
    </div>
    <div className="flex items-center gap-0.5">
      {onShowInChat && <IconButton icon="conversation" label={uiText('Ver erro no chat')} onClick={onShowInChat} className={actionClass}/>}
      {copyAvailable && <ErrorDiagnosticCopy diagnostic={diagnostic} copied={feedback === 'copied'} onFeedback={setFeedback}/>}
      <IconButton icon="close" label={uiText('Fechar aviso de erro')} onClick={onDismiss} className={actionClass}/>
    </div>
    {feedback && <span role="status" className={feedback === 'copied' ? 'sr-only' : 'col-span-2 col-start-2 mt-1 text-xs text-whx-danger'}>{uiText(feedback === 'copied' ? 'Erro copiado' : 'Não foi possível copiar o erro.')}</span>}
  </aside>
}
