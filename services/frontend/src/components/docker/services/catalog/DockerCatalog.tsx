import { translate as uiText } from "../../../../lib/workspace/localization"
import { ContentSkeleton } from '../../../presentation/chrome/Skeleton'
import { Children, cloneElement, isValidElement, useState, type ReactNode } from 'react'
import type { DockerContainer, DockerOverview } from '../../../../types'
import type { DockerSelection } from '../resources'
import { WorkbenchTabs } from '../../../presentation/tabs'
import { Input, EmptyState } from '../../../presentation/workbench'
import { Icon } from '../../../presentation/chrome/Icon'
import { DockerCondition, dockerCondition } from '../presentation'

type Category = 'containers' | 'compose' | 'images' | 'volumes' | 'networks'
export function DockerCatalog({ overview, containers, loading, logsActive = false, filter, onFilter, selection, onSelect, detail, children, onCategory, summary }: {
  summary?: ReactNode
  logsActive?: boolean
  loading: boolean
  onCategory: (category: Category) => void
  overview: DockerOverview; containers: DockerContainer[]; filter: string; onFilter: (value: string) => void
  selection: DockerSelection | null; onSelect: (value: DockerSelection) => void; detail: ReactNode; children: ReactNode
}) {
  const [category, setCategory] = useState<Category>(() => {
    const saved = localStorage.getItem('whx.docker.category')
    return ['containers', 'compose', 'images', 'volumes', 'networks'].includes(saved || '') ? saved as Category : 'containers'
  })
  const chooseCategory = (next: Category) => { setCategory(next); localStorage.setItem('whx.docker.category', next); onCategory(next) }
  const count = overview.compose_projects.length + overview.containers.length + overview.images.length + overview.volumes.length + overview.networks.length
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col p-0">
    <WorkbenchTabs label={uiText("Docker resources")} value={category} onChange={chooseCategory} className="!shrink-0 !bg-transparent !px-0 [&_[data-tab-badge]]:!text-[11px] [&_[data-tab-badge]]:!font-medium [&_[data-tab-badge]]:!min-w-6 [&_[data-tab-badge]]:!h-5" items={[
      { id: 'containers', label: uiText('Containers'), icon: 'container', badge: overview.containers.length },
      { id: 'compose', label: uiText('Compose'), icon: 'layers', badge: overview.compose_projects.length },
      { id: 'images', label: uiText('Images'), icon: 'image', badge: overview.images.length },
      { id: 'volumes', label: uiText('Volumes'), icon: 'database', badge: overview.volumes.length },
      { id: 'networks', label: uiText('Networks'), icon: 'network', badge: overview.networks.length },
    ]}/>
    {summary && <div className="border-b border-whx-border-soft px-3 py-1">{summary}</div>}
    <div data-docker-logs-active={Boolean(selection) && logsActive} className={`grid min-h-0 min-w-0 flex-1 gap-px bg-whx-border-soft @min-[960px]:grid-rows-1 ${!selection ? 'grid-cols-1 grid-rows-1' : logsActive ? '@min-[960px]:grid-cols-[280px_minmax(0,1fr)] grid-rows-[minmax(120px,25%)_minmax(0,1fr)]' : '@min-[960px]:grid-cols-[minmax(260px,38%)_minmax(0,1fr)] grid-rows-[minmax(180px,1fr)_minmax(180px,1fr)]'}`}>
      <section className="flex min-h-0 min-w-0 flex-col bg-whx-bg" aria-label={uiText("Docker resource catalogue")}>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-whx-border-soft p-2"><h3 className="sr-only">{filter ? `${count} resultado${count === 1 ? '' : 's'}` : category}</h3><Input type="search" aria-label={uiText("Filtrar recursos Docker")} placeholder={uiText("Search resources…")} value={filter} onChange={(event) => onFilter(event.target.value)} className="!h-8 !w-full !max-w-none"/>{filter && <button type="button" aria-label={uiText("Limpar filtro")} onClick={() => onFilter('')} className="grid size-8 place-items-center rounded-md text-whx-faint hover:bg-whx-hover"><Icon name="close" size={16}/></button>}</div>
        <div className="min-h-0 min-w-0 flex-1 overflow-auto bg-whx-surface" aria-label={uiText("Recursos Docker")}>
          {category === 'containers' && !filter.trim() ? <div className="min-w-[480px]" role="table" aria-label={uiText("Containers")}>
            <div role="row" className="grid grid-cols-[minmax(140px,1.3fr)_90px_minmax(140px,1fr)_90px] gap-2 border-b border-whx-border px-3 py-2 text-whx-label font-medium text-whx-faint">{['Name', 'Status', 'Image', 'Ports'].map(label => <span role="columnheader" key={label}>{uiText(label)}</span>)}</div>
            {containers.map(container => <button type="button" key={container.id} onClick={() => onSelect({ kind: 'container', key: container.id })} aria-label={`Ver detalhes do container ${container.name || container.id}`} aria-pressed={selection?.kind === 'container' && selection.key === container.id} className={`!grid !min-h-9 !w-full !grid-cols-[minmax(140px,1.3fr)_90px_minmax(140px,1fr)_90px] !items-center !gap-2 !rounded-none !border-0 !border-b !border-whx-border-soft !px-3 !py-1.5 !text-left !shadow-none focus-visible:!outline-whx-focus ${selection?.kind === 'container' && selection.key === container.id ? '!bg-whx-selection' : '!bg-transparent hover:!bg-whx-hover'}`}>
              <span className="flex min-w-0 items-center gap-2 text-whx-label font-medium"><Icon name="container" size={15}/><span className="truncate" title={container.name}>{container.name}</span></span>
              <DockerCondition state={dockerCondition(container)}/><span className="truncate text-whx-label text-whx-soft" title={container.image}>{container.image}</span><span className="truncate font-mono text-whx-caption text-whx-faint" title={container.ports}>{container.ports || '—'}</span>
            </button>)}
            {!containers.length && (loading ? <ContentSkeleton label={uiText("Loading containers")} rows={5}/> : <EmptyState icon="container" title={uiText("No containers to display")} description={uiText("Try another resource category or search.")}/>)}
          </div> : <div className="[&>section>button]:!hidden">{Children.toArray(children).map(child => isValidElement<{ category?: string }>(child) ? cloneElement(child, { category: filter.trim() ? undefined : category }) : null)}</div>}
        </div>
      </section>
      {selection && <aside className="flex min-h-0 min-w-0 flex-col overflow-auto bg-whx-surface" aria-label={uiText("Resource details")}>{detail}</aside>}
    </div>
  </div>
}
