import { Icon } from '../../../presentation/chrome/Icon'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function CommandLauncher({ onOpen, expanded = false }: { onOpen?: () => void; expanded?: boolean }) {
  return <button type="button" aria-label="Pesquisar e executar comandos" aria-keyshortcuts="Control+Shift+P Meta+Shift+P" title={expanded ? undefined : 'Pesquisar e executar comandos · Ctrl/⌘ + Shift + P'} className={`!inline-flex !size-8 !min-h-8 !shrink-0 !items-center !justify-center !gap-2.5 !rounded-md !border !border-solid !bg-transparent !p-0 !text-whx-soft !shadow-none hover:!bg-whx-hover focus-visible:!outline-whx-focus ${expanded ? '!border-transparent min-[1440px]:!h-8 min-[1440px]:!w-60 min-[1440px]:!justify-start min-[1440px]:!border-whx-border-soft min-[1440px]:!bg-whx-bg/50 min-[1440px]:!px-3' : '!border-transparent'}`} onClick={() => onOpen ? onOpen() : window.dispatchEvent(new Event('wharnex:open-commands'))}>
    <Icon name="search" size={15}/>
    {expanded && <><span className="hidden min-w-0 flex-1 truncate text-left text-whx-caption font-normal min-[1440px]:inline">{uiText('Pesquisar no projeto')}</span><kbd className="hidden shrink-0 rounded border border-whx-border-soft bg-whx-surface px-1 font-mono text-[10px] leading-4 text-whx-faint min-[1440px]:inline">Ctrl ⇧ P</kbd></>}
  </button>
}
