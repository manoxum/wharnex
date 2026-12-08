import { translate as uiText, formatMessage } from '../../../../../../lib/workspace/localization'
import { Icon } from '../../../../../presentation/chrome/Icon'
import { projectName } from './projectDisplay'

type Props = {
  path: string; pinned: boolean; busy: boolean; bound: boolean; canForget: boolean
  onPin: () => void; onCopy: () => void; onUnbind: () => void
  onForget: () => void; onBack: () => void; onLink?: () => void
}

export function ProjectActions({ path, pinned, busy, bound, canForget, onPin, onCopy, onUnbind, onForget, onBack, onLink }: Props) {
  const name = projectName(path)
  const action = '!flex !h-8 !min-h-8 !w-full !items-center !gap-2.5 !rounded-md !border-0 !bg-transparent !px-2 !py-0 !text-left !text-whx-label !font-normal !text-whx-soft !shadow-none hover:!bg-whx-hover hover:!text-whx-text focus-visible:!outline-1 focus-visible:!outline-whx-focus disabled:!opacity-40 [&>svg]:shrink-0 [&>svg]:text-whx-faint'
  return <div className="min-w-0 p-1.5">
    <header className="!flex !min-w-0 !items-center !gap-2 !border-0 !bg-transparent !px-1 !pb-1 !pt-0.5">
      <button type="button" data-project-back aria-label={uiText('Back to projects')} title={uiText('Back to projects')} onClick={onBack} className="!grid !size-6 !min-h-6 !shrink-0 !place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-faint !shadow-none hover:!bg-whx-hover focus-visible:!outline-whx-focus"><Icon name="arrow-left" size={14}/></button>
      <strong className="min-w-0 flex-1 truncate text-whx-label font-medium text-whx-text" title={path}>{name}</strong>
      <Icon name="folder" size={13}/>
    </header>
    <div className="mb-1.5 flex min-w-0 items-center gap-1 border-b border-whx-border-soft pb-2 pl-9 pr-1">
      <code className="min-w-0 flex-1 truncate font-mono text-whx-caption leading-4 text-whx-faint" title={path}>{path}</code>
      <button type="button" onClick={onCopy} aria-label={formatMessage('Copy path for {name}', { name })} title={uiText('Copy full path')} className="!grid !size-6 !min-h-6 !shrink-0 !place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-faint !shadow-none hover:!bg-whx-hover focus-visible:!outline-whx-focus"><Icon name="copy" size={12}/></button>
    </div>
    <div className="grid gap-0.5">
      <button type="button" aria-label={formatMessage(pinned ? 'Desafixar projeto {name}' : 'Fixar projeto {name}', { name })} aria-pressed={pinned} disabled={busy} onClick={onPin} className={action}><Icon name="pin" size={14}/><span>{uiText(pinned ? 'Unpin project' : 'Pin to favorites')}</span>{pinned && <span className="ml-auto text-whx-accent"><Icon name="check" size={12}/></span>}</button>
      {bound && <button type="button" aria-label={formatMessage('Desvincular {name} pelo menu de projetos', { name })} disabled={busy} onClick={onUnbind} className={action}><Icon name="close" size={14}/><span>{uiText('Close project')}</span></button>}
      {!bound && onLink && <button type="button" disabled={busy} aria-label={formatMessage('Vincular {name}', { name })} onClick={onLink} className={action}><Icon name="link" size={14}/><span>{uiText('Link to this window')}</span></button>}
      {!bound && canForget && <div className="mt-1 border-t border-whx-border-soft pt-1"><button type="button" aria-label={formatMessage('Remover {name} dos recentes', { name })} title={uiText('Remover dos recentes; mantém os ficheiros no disco')} disabled={busy} onClick={onForget} className={action}><Icon name="history" size={14}/><span>{uiText('Remove from recent projects')}</span></button></div>}
    </div>
  </div>
}
