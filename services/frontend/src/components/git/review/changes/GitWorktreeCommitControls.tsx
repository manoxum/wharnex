import { translate as uiText, formatMessage } from "../../../../lib/workspace/localization"
import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { GitCommitOutlet } from '../presentation/GitCommitOutlet'
import { Button, Input } from '../../../presentation/workbench'

export type CollectiveCommitControls = {
  repositoryCount: number
  commitReason: string
  pushReason: string
  onCommitAll: () => void
  onCommitPush: () => void
}

export function GitWorktreeCommitControls({ disabled, identityReady, selectedCount, message, onMessageChange, onCommit, collective }: {
  disabled: boolean
  identityReady: boolean
  selectedCount: number
  message: string
  onMessageChange: (message: string) => void
  onCommit: () => void
  collective?: CollectiveCommitControls
}) {
  const outlet = useContext(GitCommitOutlet)
  const ready = !disabled && Boolean(message.trim())
  const controls = <div className="grid min-w-0 shrink-0 gap-2 rounded-lg border border-whx-border-soft bg-whx-surface p-2.5">
    <label className="grid min-w-0 gap-1.5 text-whx-label font-medium text-whx-soft">
      <span>{uiText("Mensagem do commit")}</span>
      <Input type="text" value={message} disabled={disabled || !identityReady} onChange={(event) => onMessageChange(event.target.value)} placeholder={uiText("ex.: fix(ui): ajustar painel Git")} className="!h-8 !w-full"/>
    </label>
    <div className="flex flex-wrap gap-2" role="group" aria-label={uiText("Criar commits e publicar alterações")}>
      <Button tone="primary" icon="check" disabled={!ready || !identityReady || selectedCount === 0} onClick={onCommit}>{formatMessage("Commitar ({count})", { count: selectedCount })}</Button>
      {collective && <>
        <Button icon="git" disabled={!ready || Boolean(collective.commitReason)} title={collective.commitReason || formatMessage("Commitar todas as alterações em {count} repositório(s)", { count: collective.repositoryCount })} onClick={collective.onCommitAll}>{uiText("Commitar tudo")}</Button>
        <Button icon="arrow-up" disabled={!ready || Boolean(collective.commitReason || collective.pushReason)} title={collective.commitReason || collective.pushReason || uiText('Criar os commits e rever o envio para os remotos')} onClick={collective.onCommitPush}>{uiText("Commit e push")}</Button>
      </>}
    </div>
    {collective && <p className="m-0 text-whx-caption leading-relaxed text-whx-faint">{collective.commitReason || collective.pushReason || formatMessage("A mesma mensagem será usada em {count} repositório(s). Commit e push permite rever o envio após criar os commits.", { count: collective.repositoryCount })}</p>}
  </div>
  return outlet ? createPortal(controls, outlet) : controls
}
