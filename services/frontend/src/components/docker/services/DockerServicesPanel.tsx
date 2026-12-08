import { translate as uiText, formatMessage } from "../../../lib/workspace/localization"
import { useDockerOperations } from './operations'
import { DockerCatalog, DockerResourceInventory, useDockerDetailSelection } from './catalog'
import { DockerContainerDetail, DockerImageDetail, DockerVolumeDetail, DockerNetworkDetail, readDockerExpansionState, normalizeDockerOverview, dockerComposeMatches, dockerContainerMatches, dockerImageMatches, dockerVolumeMatches, dockerNetworkMatches, dockerImageKey, dockerNetworkKey, shellQuote, formatRefreshTime, type DockerExpansionState, type DockerSelection, type DockerSectionKey } from './resources'
import { DockerPanelHeader, dockerCondition, dockerContainerRunning } from './presentation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DockerOverview, Session, TerminalRunInput } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { Icon } from '../../presentation/chrome/Icon'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'

const EMPTY_OVERVIEW: DockerOverview = { compose_projects: [], containers: [], images: [], volumes: [], networks: [], refreshed_at: '' }
const REFRESH_INTERVAL_MS = 15_000
const DOCKER_EXPANSION_STATE_KEY = 'whx.docker.expansion-state'


export function DockerServicesPanel({ session, onClose, onError, onRunInTerminal }: {
  session: Session
  onClose: () => void
  onError: (message: string) => void
  onRunInTerminal?: (input: TerminalRunInput) => void
}) {
  const [overview, setOverview] = useState<DockerOverview>(EMPTY_OVERVIEW)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const { selection, root, reconcile, select, close, onKeyDown } = useDockerDetailSelection()
  const [filterText, setFilterText] = useState('')
  const [detailTab, setDetailTab] = useState<'overview' | 'logs'>('overview')
  const [logs, setLogs] = useState('')
  const [logsLoading, setLogsLoading] = useState(false)
  const [expansion, setExpansion] = useState<DockerExpansionState>(readDockerExpansionState)

  const acceptOverview = useCallback((response: DockerOverview) => {
    const next = normalizeDockerOverview(response)
    setOverview(next)
    setLoadError('')
    reconcile(next)
  }, [reconcile])

  const refresh = useCallback(async (showBusy = false) => {
    if (showBusy) setLoading(true)
    try {
      acceptOverview(await api.dockerOverview(session.id))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Não foi possível consultar o Docker')
    } finally {
      if (showBusy) setLoading(false)
    }
  }, [acceptOverview, session.id])

  useEffect(() => {
    window.localStorage.setItem(DOCKER_EXPANSION_STATE_KEY, JSON.stringify(expansion))
  }, [expansion])

  useEffect(() => {
    let active = true
    setLoading(true)
    api.dockerOverview(session.id)
      .then((response) => { if (active) acceptOverview(response) })
      .catch((error) => { if (active) setLoadError(error instanceof Error ? error.message : 'Não foi possível consultar o Docker') })
      .finally(() => { if (active) setLoading(false) })
    const timer = window.setInterval(() => { if (active) void refresh(false) }, REFRESH_INTERVAL_MS)
    return () => { active = false; window.clearInterval(timer) }
  }, [acceptOverview, refresh, session.id])

  const normalizedFilter = filterText.trim().toLocaleLowerCase()
  const selectedContainer = useMemo(() => selection?.kind === 'container' ? overview.containers.find((container) => container.id === selection.key) : undefined, [overview.containers, selection])
  const selectedImage = useMemo(() => selection?.kind === 'image' ? overview.images.find((image) => dockerImageKey(image) === selection.key) : undefined, [overview.images, selection])
  const selectedVolume = useMemo(() => selection?.kind === 'volume' ? overview.volumes.find((volume) => volume.name === selection.key) : undefined, [overview.volumes, selection])
  const selectedNetwork = useMemo(() => selection?.kind === 'network' ? overview.networks.find((network) => dockerNetworkKey(network) === selection.key) : undefined, [overview.networks, selection])
  const running = selectedContainer ? dockerContainerRunning(selectedContainer) : false

  const filtered = useMemo(() => {
    const projectMatches = new Map(overview.compose_projects.map((project) => [project.name, dockerComposeMatches(project, normalizedFilter)]))
    const containers = overview.containers.filter((container) => dockerContainerMatches(container, normalizedFilter))
    const composeProjects = overview.compose_projects.filter((project) => projectMatches.get(project.name) || overview.containers.some((container) => container.compose_project === project.name && dockerContainerMatches(container, normalizedFilter)))
    const standaloneContainers = overview.containers.filter((container) => !container.compose_project && dockerContainerMatches(container, normalizedFilter))
    const images = overview.images.filter((image) => dockerImageMatches(image, normalizedFilter))
    const volumes = overview.volumes.filter((volume) => dockerVolumeMatches(volume, normalizedFilter))
    const networks = overview.networks.filter((network) => dockerNetworkMatches(network, normalizedFilter))
    return { projectMatches, containers, composeProjects, standaloneContainers, images, volumes, networks }
  }, [normalizedFilter, overview])


  async function loadLogs(container = selectedContainer) {
    if (!container) return
    setLogsLoading(true)
    try {
      const result = await api.dockerContainerLogs(session.id, container.id, 300)
      setLogs(result.content || '')
      setDetailTab('logs')
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível carregar os logs do container')
    } finally {
      setLogsLoading(false)
    }
  }

  const { actionBusy, composeBusy, resourceBusy, runAction, runComposeRedeploy, runComposeDown, removeResource } = useDockerOperations({ sessionId: session.id, selectedContainer, detailTab, refresh, loadLogs, onError })

  function selectResource(next: DockerSelection) {
    select(next)
    if (next.kind === 'container') setDetailTab('overview')
  }

  function openTerminal(container = selectedContainer) {
    if (!container || !onRunInTerminal || !dockerContainerRunning(container)) return
    onRunInTerminal({ command: `docker exec -it ${shellQuote(container.id)} sh`, cwd: '.', label: `Docker · ${container.name}` })
  }

  function toggleSection(key: DockerSectionKey) {
    setExpansion((current) => ({ ...current, sections: { ...current.sections, [key]: !current.sections[key] } }))
  }

  function toggleProject(name: string) {
    setExpansion((current) => ({ ...current, projects: { ...current.projects, [name]: !(current.projects[name] ?? false) } }))
  }

  return <section ref={root} onKeyDown={onKeyDown} className="@container flex h-full min-h-0 min-w-0 flex-col bg-whx-bg text-whx-text" aria-label={uiText("Serviços Docker")}>
    <DockerPanelHeader loading={loading} onRefresh={() => void refresh(true)} onClose={onClose}/>

    {loadError ? <div className="m-3 flex flex-wrap items-center gap-3 rounded-lg border border-whx-warning/30 bg-whx-warning/10 p-3 text-whx-label text-whx-warning [&>div]:grid [&>div]:min-w-0 [&>div]:flex-1 [&_span]:break-words [&_span]:text-whx-faint"><Icon name="alert" size={16}/><div><strong>{uiText("Docker indisponível")}</strong><span>{loadError}</span></div><button type="button" onClick={() => void refresh(true)}>{uiText("Tentar novamente")}</button></div> : null}

    <DockerCatalog summary={<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-whx-faint"><span>{formatMessage("{running} ativos · {errors} falhas · {total} containers", { running: overview.containers.filter(dockerContainerRunning).length, errors: overview.containers.filter((item) => dockerCondition(item) === 'error').length, total: overview.containers.length })}</span><span>{overview.refreshed_at ? formatMessage("Atualizado às {time}", { time: formatRefreshTime(overview.refreshed_at) }) : ''}</span></div>} logsActive={Boolean(selectedContainer) && detailTab === 'logs'} loading={loading} overview={{ ...overview, compose_projects: filtered.composeProjects, containers: filtered.containers, images: filtered.images, volumes: filtered.volumes, networks: filtered.networks }} onCategory={(category) => { if (!expansion.sections[category]) toggleSection(category) }} containers={filtered.containers} filter={filterText} onFilter={setFilterText} selection={selection} onSelect={selectResource} detail={<>      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto bg-whx-bg">
        {selectedContainer ? <DockerContainerDetail onClose={close} container={selectedContainer} running={running} detailTab={detailTab} logs={logs} logsLoading={logsLoading} actionBusy={actionBusy} onRunAction={runAction} onOpenTerminal={openTerminal} onLoadLogs={loadLogs} onSelectTab={setDetailTab} hasTerminal={Boolean(onRunInTerminal)}/> : null}
        {selectedImage ? <DockerImageDetail onClose={close} image={selectedImage}/> : null}
        {selectedVolume ? <DockerVolumeDetail onClose={close} volume={selectedVolume} resourceBusy={Boolean(resourceBusy)} onRemove={() => void removeResource('volume', selectedVolume.name, Boolean(selectedVolume.in_use))}/> : null}
        {selectedNetwork ? <DockerNetworkDetail onClose={close} network={selectedNetwork} resourceBusy={Boolean(resourceBusy)} onRemove={() => void removeResource('network', selectedNetwork.name, Boolean(selectedNetwork.in_use))}/> : null}
        {!selectedContainer && !selectedImage && !selectedVolume && !selectedNetwork ? (loading ? <ContentSkeleton label={uiText("A carregar recursos Docker")} rows={6}/> : <div className="m-auto grid max-w-sm justify-items-center gap-3 p-6 text-center text-whx-label leading-relaxed text-whx-faint [&>strong]:text-whx-text"><Icon name="container" size={22}/><strong>{uiText("Selecione um recurso")}</strong><span>{uiText("Escolha um container, imagem, volume ou rede para ver informação detalhada e as ações disponíveis.")}</span></div>) : null}
      </div></>}>


        <DockerResourceInventory overview={overview} filtered={filtered} normalizedFilter={normalizedFilter} expansion={expansion} selection={selection} selectResource={selectResource} toggleSection={toggleSection} toggleProject={toggleProject} composeBusy={composeBusy} resourceBusy={resourceBusy} runComposeRedeploy={runComposeRedeploy} runComposeDown={runComposeDown} removeResource={removeResource}/>

    </DockerCatalog>
  </section>
}
