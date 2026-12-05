import type { DockerComposeProject, DockerComposeService, DockerContainer, DockerImage, DockerNetwork, DockerOverview, DockerVolume } from '../../../../types'
export type DockerSelection = { kind: 'container' | 'image' | 'volume' | 'network'; key: string }
export type DockerSectionKey = 'compose' | 'containers' | 'images' | 'volumes' | 'networks'
export type DockerSectionIcon = 'package' | 'container' | 'image' | 'database' | 'network'
export type DockerExpansionState = { sections: Record<DockerSectionKey, boolean>; projects: Record<string, boolean> }
const DOCKER_EXPANSION_STATE_KEY = 'whx.docker.expansion-state'
const DEFAULT_DOCKER_SECTIONS: Record<DockerSectionKey, boolean> = { compose: false, containers: false, images: false, volumes: false, networks: false }

export function readDockerExpansionState(): DockerExpansionState {
  try {
    const raw = window.localStorage.getItem(DOCKER_EXPANSION_STATE_KEY)
    if (!raw) return { sections: { ...DEFAULT_DOCKER_SECTIONS }, projects: {} }
    const parsed = JSON.parse(raw) as Partial<DockerExpansionState>
    const sections = { ...DEFAULT_DOCKER_SECTIONS }
    for (const key of Object.keys(sections) as DockerSectionKey[]) {
      if (typeof parsed.sections?.[key] === 'boolean') sections[key] = Boolean(parsed.sections[key])
    }
    const projects = Object.fromEntries(Object.entries(parsed.projects ?? {}).filter(([, value]) => typeof value === 'boolean').map(([key, value]) => [key, Boolean(value)]))
    return { sections, projects }
  } catch {
    return { sections: { ...DEFAULT_DOCKER_SECTIONS }, projects: {} }
  }
}

export function normalizeDockerOverview(value: DockerOverview): DockerOverview {
  return {
    ...value,
    compose_projects: Array.isArray(value.compose_projects) ? value.compose_projects.map((project) => ({
      ...project,
      config_files: Array.isArray(project.config_files) ? project.config_files : [],
      services: Array.isArray(project.services) ? project.services : [],
    })) : [],
    containers: Array.isArray(value.containers) ? value.containers : [],
    images: Array.isArray(value.images) ? value.images : [],
    volumes: Array.isArray(value.volumes) ? value.volumes : [],
    networks: Array.isArray(value.networks) ? value.networks : [],
  }
}

export function firstDockerSelection(overview: DockerOverview): DockerSelection | null {
  if (overview.containers[0]) return { kind: 'container', key: overview.containers[0].id }
  if (overview.images[0]) return { kind: 'image', key: dockerImageKey(overview.images[0]) }
  if (overview.volumes[0]) return { kind: 'volume', key: overview.volumes[0].name }
  if (overview.networks[0]) return { kind: 'network', key: dockerNetworkKey(overview.networks[0]) }
  return null
}

export function dockerSelectionExists(overview: DockerOverview, selection: DockerSelection) {
  if (selection.kind === 'container') return overview.containers.some((container) => container.id === selection.key)
  if (selection.kind === 'image') return overview.images.some((image) => dockerImageKey(image) === selection.key)
  if (selection.kind === 'volume') return overview.volumes.some((volume) => volume.name === selection.key)
  return overview.networks.some((network) => dockerNetworkKey(network) === selection.key)
}

export function dockerMatches(query: string, ...values: Array<string | number | boolean | undefined>) {
  if (!query) return true
  return values.some((value) => String(value ?? '').toLocaleLowerCase().includes(query))
}

export function dockerComposeMatches(project: DockerComposeProject, query: string) { return dockerMatches(query, project.name, project.container_count, project.running_count, project.error_count, project.stopped_count, ...(project.config_files ?? []), ...(project.services ?? []).flatMap((service) => [service.name, service.container_count, service.running_count, service.error_count, dockerComposeServiceStatus(service).label])) }

export function dockerContainerMatches(container: DockerContainer, query: string) { return dockerMatches(query, container.id, container.name, container.image, container.state, container.condition, container.status, container.ports, container.networks, container.compose_project, container.compose_service, container.exit_code, container.error) }

export function dockerImageMatches(image: DockerImage, query: string) { return dockerMatches(query, image.id, image.repository, image.tag, image.size, image.created_since, image.in_use ? 'em uso' : 'livre', image.container_count) }

export function dockerVolumeMatches(volume: DockerVolume, query: string) { return dockerMatches(query, volume.name, volume.driver, volume.mountpoint, volume.scope, volume.in_use ? 'em uso' : 'livre', volume.container_count) }

export function dockerNetworkMatches(network: DockerNetwork, query: string) { return dockerMatches(query, network.id, network.name, network.driver, network.scope, network.internal ? 'internal' : 'externa', network.in_use ? 'em uso' : 'livre', network.container_count) }

export function dockerImageKey(image: DockerImage) { return `${image.id}:${image.repository}:${image.tag}` }

export function dockerNetworkKey(network: DockerNetwork) { return network.id || network.name }

export function dockerNetworkBuiltIn(network: DockerNetwork) { return ['bridge', 'host', 'none'].includes(network.name) }

export function dockerUsageDescription(inUse: boolean, count = 0) { return inUse ? `${count || 1} container${count === 1 ? '' : 's'} associado${count === 1 ? '' : 's'}` : 'Sem containers associados' }

export function dockerComposeTone(project: DockerComposeProject) { if (project.error_count > 0) return 'error'; if (project.container_count > 0 && project.running_count === project.container_count) return 'running'; if (project.running_count > 0) return 'warning'; return 'stopped' }

export function composeSummary(project: DockerComposeProject) { return `${project.running_count}/${project.container_count} running${project.error_count ? ` · ${project.error_count} erro` : ''}` }

export function dockerComposeServiceStatus(service: DockerComposeService): { tone: 'running' | 'warning' | 'error' | 'stopped'; label: string; detail: string } {
  if (service.error_count > 0) return { tone: 'error', label: 'Erro', detail: `${service.error_count} com erro · ${service.container_count} container${service.container_count === 1 ? '' : 's'}` }
  if (service.running_count > 0) return { tone: service.running_count === service.container_count ? 'running' : 'warning', label: 'Ativo', detail: `${service.running_count}/${service.container_count} container${service.container_count === 1 ? '' : 's'} ativo${service.running_count === 1 ? '' : 's'}` }
  if (service.container_count > 0) return { tone: 'stopped', label: 'Parado', detail: `${service.container_count} container${service.container_count === 1 ? '' : 's'} parado${service.container_count === 1 ? '' : 's'}` }
  return { tone: 'stopped', label: 'Sem container', detail: 'Definido no YAML, sem container criado' }
}

export function shellQuote(value: string) { return `'${value.replace(/'/g, `'"'"'`)}'` }

export function formatRefreshTime(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }
