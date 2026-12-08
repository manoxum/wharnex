import type { GitOverview } from '../../../../types'
import { formatMessage, interfaceLocale, translate as uiText } from '../../../../lib/workspace/localization'
import { Button, IconButton } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'

type Props = { tags: GitOverview['tags']; version: string; disabled: boolean; onNew: () => void; onCopy: (tag: string) => void }
export function ReleaseInventory({ tags, version, disabled, onNew, onCopy }: Props) {
  return <section aria-label={uiText('Tags e releases')} className="grid min-w-0 gap-2 border-t border-whx-border-soft pt-3">
    <header className="flex min-w-0 flex-wrap items-center gap-2">
      <Icon name="package" size={17}/><h3 className="!m-0 min-w-0 flex-1 !text-whx-label !font-semibold">{uiText('Tags e releases')} <span className="ml-1 font-normal text-whx-faint">{tags.length}</span></h3>
      {version && <span className="font-mono text-whx-caption text-whx-faint" title={uiText('Versão atual do projeto')}>{version}</span>}
      <Button className="!min-h-7 !px-2 !py-1 !text-whx-caption" icon="plus" disabled={disabled} onClick={onNew}>{uiText('Nova release')}</Button>
    </header>
    {!tags.length ? <p className="!m-0 py-2 !text-whx-caption !text-whx-faint">{uiText('Ainda não existem tags. Crie uma release para publicar uma versão.')}</p>
      : <ul className="!m-0 grid max-h-60 min-w-0 list-none divide-y divide-whx-border-soft overflow-auto !p-0">
        {tags.map(tag => <li key={tag.name} className="flex min-h-9 min-w-0 items-center gap-2 py-1">
          <span className="shrink-0 text-whx-faint"><Icon name="package" size={14}/></span><strong className="min-w-0 flex-1 truncate text-whx-label font-medium" title={tag.name}>{tag.name}</strong>
          <span className="hidden text-whx-caption text-whx-faint sm:block">{tag.created_at ? new Date(tag.created_at).toLocaleDateString(interfaceLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : uiText('Tag local')}</span>
          <code className="text-whx-caption text-whx-faint">{tag.commit_sha.slice(0, 8)}</code>
          <IconButton className="!size-6 !min-h-6" icon="copy" label={formatMessage('Copiar tag {name}', { name: tag.name })} onClick={() => onCopy(tag.name)}/>
        </li>)}
      </ul>}
  </section>
}
