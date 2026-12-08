import { translate as uiText } from "../../../../lib/workspace/localization"
import { Children, cloneElement, isValidElement } from 'react'
import type { DockerOverview } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { DockerContainerRow, DockerStateDot } from '../presentation'
import { DockerSection, DockerResourceRow, DockerUsageBadge, DockerEmpty, dockerContainerMatches, dockerImageKey, dockerNetworkKey, dockerNetworkBuiltIn, dockerComposeTone, composeSummary, type DockerExpansionState, type DockerSelection, type DockerSectionKey } from '../resources'

type Props = {
  category?: 'compose' | 'images' | 'volumes' | 'networks'; overview: DockerOverview; filtered: { projectMatches: Map<string, boolean>; composeProjects: DockerOverview['compose_projects']; standaloneContainers: DockerOverview['containers']; images: DockerOverview['images']; volumes: DockerOverview['volumes']; networks: DockerOverview['networks'] }
  normalizedFilter: string; expansion: DockerExpansionState; selection: DockerSelection | null
  selectResource: (selection: DockerSelection) => void; toggleSection: (key: DockerSectionKey) => void; toggleProject: (name: string) => void
  composeBusy: string; resourceBusy: string; runComposeRedeploy: (project: DockerOverview['compose_projects'][number]) => Promise<void>; runComposeDown: (project: DockerOverview['compose_projects'][number]) => Promise<void>
  removeResource: (kind: 'volume' | 'network', key: string, inUse: boolean) => Promise<void>
}

export function DockerResourceInventory({ category, overview, filtered, normalizedFilter, expansion, selection, selectResource, toggleSection, toggleProject, composeBusy, resourceBusy, runComposeRedeploy, runComposeDown, removeResource }: Props) {
  const expanded = expansion.sections, expandedProjects = expansion.projects
  const sections = <>        <DockerSection label={uiText("Compose")} icon="package" count={filtered.composeProjects.length} open={Boolean(normalizedFilter) || expanded.compose} onToggle={() => toggleSection('compose')}>
          {filtered.composeProjects.map((project) => {
            const projectOpen = Boolean(normalizedFilter) || (expandedProjects[project.name] ?? false)
            const showAllProjectContainers = Boolean(filtered.projectMatches.get(project.name))
            const containers = overview.containers.filter((container) => container.compose_project === project.name && (showAllProjectContainers || dockerContainerMatches(container, normalizedFilter)))
            return <div className="border-b border-whx-border-soft last:border-b-0" key={project.name}>
              <div className="flex min-h-10 min-w-0 items-center gap-2 bg-whx-bg/60 px-3 py-2">
                <button type="button" className="!grid !min-w-0 !flex-1 !grid-cols-[12px_28px_minmax(0,1fr)] !items-center !gap-2 !border-0 !bg-transparent !p-0 !text-left !text-whx-soft focus-visible:!outline-whx-focus [&[aria-expanded=true]>svg:first-child]:rotate-90" aria-expanded={projectOpen} aria-label={`${projectOpen ? 'Recolher' : 'Expandir'} Compose ${project.name}`} onClick={() => toggleProject(project.name)}>
                  <Icon name="chevron-right" size={10}/>
                  <span className="relative grid size-7 place-items-center rounded-md bg-whx-surface text-whx-soft"><Icon name="layers" size={17}/><span className="absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-whx-surface"><DockerStateDot tone={dockerComposeTone(project, overview.containers)}/></span></span>
                  <span className="grid min-w-0 flex-1 gap-1 [&>strong]:truncate [&>strong]:text-whx-label [&>strong]:font-semibold [&>small]:truncate [&>small]:font-normal [&>small]:text-whx-caption [&>small]:text-whx-faint"><strong>{project.name}</strong><small>{composeSummary(project, overview.containers)}</small></span>
                </button>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <button type="button" className="!grid !size-8 !min-h-8 !shrink-0 !place-items-center !rounded-md !border-0 !bg-transparent !p-0 !text-whx-soft hover:!bg-whx-hover disabled:!opacity-40" disabled={Boolean(composeBusy) || project.protected || !project.redeploy_available} onClick={() => void runComposeRedeploy(project)} title={project.protected ? 'Este Compose contém o backend Wharnex' : project.redeploy_available ? 'Recriar os containers com a configuração Compose atual' : project.redeploy_reason || 'Redeploy indisponível'} aria-label={`Redeploy Compose ${project.name}`}><Icon name="refresh" size={15}/></button>
                  <button type="button" className="!grid !size-8 !min-h-8 !shrink-0 !place-items-center !rounded-md !border-0 !bg-transparent !p-0 !text-whx-faint hover:!text-whx-danger hover:!bg-whx-hover disabled:!opacity-40" disabled={Boolean(composeBusy) || project.protected} onClick={() => void runComposeDown(project)} title={project.protected ? 'Este Compose contém o backend Wharnex' : 'Docker Compose Down'} aria-label={`Docker Compose Down ${project.name}`}><Icon name="pause" size={15}/></button>
                </div>
              </div>
              {projectOpen ? <>
                <div className="py-1">{containers.map((container) => <DockerContainerRow key={container.id} container={container} active={selection?.kind === 'container' && selection.key === container.id} onSelect={() => selectResource({ kind: 'container', key: container.id })}/>)}</div>
              </> : null}
            </div>
          })}
          {!filtered.composeProjects.length && <DockerEmpty text={normalizedFilter ? 'Nenhum Compose corresponde ao filtro' : 'Nenhum projeto Compose detetado'}/>}
        </DockerSection>

        <DockerSection label={uiText("Containers soltos")} icon="container" count={filtered.standaloneContainers.length} open={Boolean(normalizedFilter) || expanded.containers} onToggle={() => toggleSection('containers')}>
          {filtered.standaloneContainers.map((container) => <DockerContainerRow key={container.id} container={container} active={selection?.kind === 'container' && selection.key === container.id} onSelect={() => selectResource({ kind: 'container', key: container.id })}/>) }
          {!filtered.standaloneContainers.length && <DockerEmpty text={normalizedFilter ? 'Nenhum container independente corresponde ao filtro' : 'Todos os containers pertencem a um Compose'}/>}
        </DockerSection>

        <DockerSection label={uiText("Images")} icon="image" count={filtered.images.length} open={Boolean(normalizedFilter) || expanded.images} onToggle={() => toggleSection('images')}>
          {filtered.images.map((image) => <DockerResourceRow key={dockerImageKey(image)} icon="image" title={`${image.repository}:${image.tag}`} subtitle={`${image.size}${image.created_since ? ` · ${image.created_since}` : ''}`} active={selection?.kind === 'image' && selection.key === dockerImageKey(image)} selectLabel={`Ver detalhes da imagem ${image.repository}:${image.tag}`} onSelect={() => selectResource({ kind: 'image', key: dockerImageKey(image) })} usage={<DockerUsageBadge inUse={Boolean(image.in_use)} count={image.container_count}/>}/>) }
          {!filtered.images.length && <DockerEmpty text={normalizedFilter ? 'Nenhuma imagem corresponde ao filtro' : 'Nenhuma imagem'}/>}
        </DockerSection>

        <DockerSection label={uiText("Volumes")} icon="database" count={filtered.volumes.length} open={Boolean(normalizedFilter) || expanded.volumes} onToggle={() => toggleSection('volumes')}>
          {filtered.volumes.map((volume) => <DockerResourceRow key={volume.name} icon="database" title={volume.name} subtitle={`${volume.driver}${volume.scope ? ` · ${volume.scope}` : ''}`} active={selection?.kind === 'volume' && selection.key === volume.name} selectLabel={`Ver detalhes do volume ${volume.name}`} onSelect={() => selectResource({ kind: 'volume', key: volume.name })} usage={<DockerUsageBadge inUse={Boolean(volume.in_use)} count={volume.container_count}/>} action={<button type="button" className="!grid !size-8 !shrink-0 !place-items-center !border-0 !bg-transparent !p-0 !text-whx-danger hover:!bg-whx-hover disabled:!opacity-40" disabled={Boolean(volume.in_use) || Boolean(resourceBusy)} onClick={() => void removeResource('volume', volume.name, Boolean(volume.in_use))} title={volume.in_use ? 'Volume em uso' : 'Eliminar volume'} aria-label={`Eliminar volume ${volume.name}`}><Icon name="trash" size={12}/></button>}/>) }
          {!filtered.volumes.length && <DockerEmpty text={normalizedFilter ? 'Nenhum volume corresponde ao filtro' : 'Nenhum volume'}/>}
        </DockerSection>

        <DockerSection label={uiText("Networks")} icon="network" count={filtered.networks.length} open={Boolean(normalizedFilter) || expanded.networks} onToggle={() => toggleSection('networks')}>
          {filtered.networks.map((network) => {
            const builtIn = dockerNetworkBuiltIn(network)
            return <DockerResourceRow key={dockerNetworkKey(network)} icon="network" title={network.name} subtitle={`${network.driver}${network.internal ? ' · internal' : ''}${builtIn ? ' · sistema' : ''}`} active={selection?.kind === 'network' && selection.key === dockerNetworkKey(network)} selectLabel={`Ver detalhes da rede ${network.name}`} onSelect={() => selectResource({ kind: 'network', key: dockerNetworkKey(network) })} usage={<DockerUsageBadge inUse={Boolean(network.in_use)} count={network.container_count}/>} action={<button type="button" className="!grid !size-8 !shrink-0 !place-items-center !border-0 !bg-transparent !p-0 !text-whx-danger hover:!bg-whx-hover disabled:!opacity-40" disabled={Boolean(network.in_use) || builtIn || Boolean(resourceBusy)} onClick={() => void removeResource('network', network.name, Boolean(network.in_use))} title={builtIn ? 'Rede Docker do sistema' : network.in_use ? 'Rede em uso' : 'Eliminar rede'} aria-label={`Eliminar rede ${network.name}`}><Icon name="trash" size={12}/></button>}/>
          })}
          {!filtered.networks.length && <DockerEmpty text={normalizedFilter ? 'Nenhuma rede corresponde ao filtro' : 'Nenhuma rede'}/>}
        </DockerSection></>
  if (!category) return sections
  return <div className="[&>section>button]:!hidden">{Children.toArray(sections.props.children).filter(isValidElement).map((child, index) => category === ['compose', 'containers', 'images', 'volumes', 'networks'][index] && isValidElement<{ open: boolean }>(child) ? cloneElement(child, { open: true }) : null)}</div>
}
