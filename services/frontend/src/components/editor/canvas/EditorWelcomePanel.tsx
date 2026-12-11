import { translate as uiText } from '../../../lib/workspace/localization'
import { Icon } from '../../presentation/chrome/Icon'
import { Button } from '../../presentation/workbench'
export function EditorWelcomePanel({onFindFile,onSearch}: {onFindFile?: () => void; onSearch?: () => void}) {
 return <section className="grid min-h-0 min-w-0 flex-1 place-items-center overflow-y-auto bg-whx-bg px-6 py-8" aria-label={uiText('Editor sem ficheiro aberto')}><div className="grid w-full max-w-sm justify-items-center gap-4 text-center">
  <span className="grid size-12 place-items-center rounded-xl border border-whx-border-soft bg-whx-surface text-whx-faint"><Icon name="code" size={23}/></span>
  <div className="grid gap-2"><strong className="text-whx-body font-semibold text-whx-text">{uiText('Open a file to start editing')}</strong><p className="!m-0 text-whx-label leading-relaxed text-whx-faint">{uiText('Choose a file in the Explorer, or find it by name. Open tabs and drafts stay available.')}</p></div>
  <div className="flex flex-wrap justify-center gap-2"><Button icon="search" onClick={onFindFile}><span>{uiText('Find file')}</span><kbd className="ml-2 text-whx-caption text-whx-faint">Shift ×2</kbd></Button><Button icon="workspace" onClick={onSearch}>{uiText('Search project')}</Button></div>
 </div></section>
}
