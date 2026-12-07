import { Icon } from '../../presentation/chrome/Icon'
import { IconButton, PanelHeader } from '../../presentation/workbench'
import { translate as uiText } from '../../../lib/workspace/localization'

export function ProjectExplorerHeader({ projectPath, expanded, loading, onCreateFile, onCreateFolder, onCollapse, onRefresh, onClose, query, onQuery, changesOnly, onChangesOnly, onPasteRoot, canPaste }: {
  onPasteRoot: () => void; canPaste: boolean
  query: string; onQuery: (value: string) => void; changesOnly: boolean; onChangesOnly: () => void
  projectPath: string; expanded: boolean; loading: boolean
  onCreateFile: () => void; onCreateFolder: () => void; onCollapse: () => void; onRefresh: () => void; onClose: () => void
}) {
  const projectName = projectPath.split(/[\\/]/).filter(Boolean).at(-1) || projectPath
  return <div className="shrink-0 border-b border-whx-border-soft bg-whx-surface" title={projectPath}>
    <PanelHeader translateTitle={false} title={projectName} icon="folder" actions={<IconButton label={uiText('Fechar explorador')} icon="close" onClick={onClose}/>}/>
    <div className="flex h-8 items-center gap-1 border-b border-whx-border-soft bg-whx-side px-2" role="toolbar" aria-label={uiText('Ações do projeto')}>
      <IconButton label={uiText('Novo ficheiro')} icon="new-file" onClick={onCreateFile}/>
      <IconButton label={uiText('Nova pasta')} icon="new-folder" onClick={onCreateFolder}/>
      <IconButton label="Paste into project root" icon="clipboard" disabled={!canPaste || loading} onClick={onPasteRoot}/>
      <span className="ml-1 min-w-0 flex-1 truncate text-[calc(10px*var(--ui-font-scale))] text-whx-faint" title={projectPath}>{projectPath}</span>
      <div className="flex gap-0.5"><IconButton label={uiText('Recolher todas as pastas')} icon="collapse" disabled={!expanded} onClick={onCollapse}/><IconButton label={uiText('Atualizar ficheiros')} icon="refresh" disabled={loading} onClick={onRefresh}/></div>
    </div>
    <div className="px-2 py-2">
      <div className="flex h-8 min-w-0 items-center gap-2 rounded-md border border-whx-border-soft bg-whx-surface px-2 transition-colors hover:border-whx-border focus-within:border-whx-primary/50 focus-within:ring-1 focus-within:ring-whx-primary/15">
        <span className="pointer-events-none flex shrink-0 text-whx-faint"><Icon name="search" size={13}/></span>
        <input type="search" aria-label={uiText("Filter project files")} placeholder={uiText("Find files…")} value={query} onChange={event => onQuery(event.target.value)} className="!m-0 !h-full !min-h-0 !w-0 !min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !text-whx-caption !text-whx-text !shadow-none !outline-none !ring-0 placeholder:!text-whx-faint [&::-webkit-search-cancel-button]:appearance-none"/>
        {query && <button type="button" aria-label="Clear file filter" title="Clear filter" onClick={() => onQuery('')} className="grid size-5 shrink-0 place-items-center rounded border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-hover hover:text-whx-text focus-visible:outline-whx-focus"><Icon name="close" size={12}/></button>}
        <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-whx-border-soft"/>
        <button type="button" aria-label="Show changed files" title="Show changed files" aria-pressed={changesOnly} className={`grid size-6 shrink-0 place-items-center rounded border-0 p-0 transition-colors hover:bg-whx-hover focus-visible:outline-whx-focus ${changesOnly ? 'bg-whx-selection text-whx-primary' : 'bg-transparent text-whx-faint hover:text-whx-text'}`} onClick={onChangesOnly}><Icon name="git" size={14}/></button>
      </div>
    </div>
  </div>
}
