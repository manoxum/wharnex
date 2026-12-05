import type { DockerContainer, DockerContainerAction, DockerImage, DockerNetwork, DockerVolume } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { DockerDetailTabs } from '../DockerDetailTabs'
import { DockerCondition, dockerCondition, dockerConditionLabel } from '../presentation'
import { DockerLogsView } from './DockerLogsView'
import { DockerDetailHeading, DockerFact, DockerUsageBadge } from './ResourceChrome'
import { dockerNetworkBuiltIn, dockerUsageDescription } from './resourceModel'

export function DockerContainerDetail({ container, running, detailTab, logs, logsLoading, actionBusy, onRunAction, onOpenTerminal, onLoadLogs, onSelectTab, hasTerminal }: {
  container: DockerContainer
  running: boolean
  detailTab: 'overview' | 'logs'
  logs: string
  logsLoading: boolean
  actionBusy: DockerContainerAction | ''
  onRunAction: (action: DockerContainerAction) => Promise<void>
  onOpenTerminal: (container?: DockerContainer) => void
  onLoadLogs: (container?: DockerContainer) => Promise<void>
  onSelectTab: (tab: 'overview' | 'logs') => void
  hasTerminal: boolean
}) {
  const condition = dockerCondition(container)
  return <>
    <DockerDetailHeading icon="container" title={container.name} subtitle={container.image} badge={<DockerCondition state={condition}/>}/>
    <div data-container-detail-controls className="flex min-w-0 shrink-0 items-center border-b border-whx-border-soft bg-whx-surface">
      <DockerDetailTabs value={detailTab} onChange={(tab) => { if (tab === 'logs') void onLoadLogs(container); else onSelectTab(tab) }}/>
      <div className="ml-auto flex shrink-0 items-center gap-1 border-l border-whx-border-soft px-2 [&>button]:!grid [&>button]:!size-8 [&>button]:!min-h-8 [&>button]:!place-items-center [&>button]:!rounded-md [&>button]:!border-0 [&>button]:!bg-transparent [&>button]:!p-0 [&>button]:!text-whx-soft [&>button:hover]:!bg-whx-hover [&>button:disabled]:!opacity-40" role="toolbar" aria-label={`Ações de ${container.name}`}>
        <button type="button" aria-label={running ? 'Stop' : 'Start'} title={running ? 'Stop container' : 'Start container'} disabled={Boolean(actionBusy) || container.protected} onClick={() => void onRunAction(running ? 'stop' : 'start')}><Icon name={running ? 'pause' : 'play'} size={14}/></button>
        <button type="button" aria-label="Restart" title="Restart container" disabled={Boolean(actionBusy) || container.protected} onClick={() => void onRunAction('restart')}><Icon name="refresh" size={14}/></button>
        <button type="button" aria-label="Terminal" title="Open container terminal" disabled={!running || !hasTerminal} onClick={() => onOpenTerminal(container)}><Icon name="terminal" size={14}/></button>
      </div>
    </div>
    {container.protected ? <div className="mx-4 mt-3 flex items-start gap-2 rounded-md border border-whx-warning/25 bg-whx-warning/5 p-3 text-whx-caption leading-relaxed text-whx-warning [&>svg]:shrink-0"><Icon name="shield" size={12}/><span>Este é o backend que serve o Wharnex. Start/Stop/Restart e Compose Down ficam bloqueados para não cortar a própria operação em curso.</span></div> : null}
    {detailTab === 'overview' ? <div className="grid gap-0 px-4 py-3">
      <DockerFact label="Container ID" value={container.id}/>
      <DockerFact label="Condição" value={dockerConditionLabel(condition)}/>
      <DockerFact label="Estado Docker" value={container.status || container.state}/>
      <DockerFact label="Compose" value={container.compose_project ? `${container.compose_project}${container.compose_service ? ` / ${container.compose_service}` : ''}` : 'Container independente'}/>
      <DockerFact label="Imagem" value={container.image}/>
      <DockerFact label="Portas" value={container.ports || 'Sem portas publicadas'}/>
      <DockerFact label="Redes" value={container.networks || 'Sem rede reportada'}/>
      {container.error ? <DockerFact label="Erro" value={container.error}/> : null}
      {container.exit_code ? <DockerFact label="Exit code" value={String(container.exit_code)}/> : null}
    </div> : <DockerLogsView key={container.id} logs={logs} logsLoading={logsLoading} onRefresh={() => void onLoadLogs(container)}/>}
  </>
}

export function DockerImageDetail({ image }: { image: DockerImage }) {
  const name = `${image.repository}:${image.tag}`
  return <>
    <DockerDetailHeading icon="image" title={name} subtitle="Imagem Docker" badge={<DockerUsageBadge inUse={Boolean(image.in_use)} count={image.container_count}/>}/>
    <div className="grid gap-0 px-4 py-3">
      <DockerFact label="Repository" value={image.repository || '<none>'}/>
      <DockerFact label="Tag" value={image.tag || '<none>'}/>
      <DockerFact label="Image ID" value={image.id}/>
      <DockerFact label="Tamanho" value={image.size || 'Não reportado'}/>
      <DockerFact label="Criada" value={image.created_since || 'Não reportado'}/>
      <DockerFact label="Utilização" value={dockerUsageDescription(Boolean(image.in_use), image.container_count)}/>
    </div>
  </>
}

export function DockerVolumeDetail({ volume, resourceBusy, onRemove }: { volume: DockerVolume; resourceBusy: boolean; onRemove: () => void }) {
  return <>
    <DockerDetailHeading icon="database" title={volume.name} subtitle="Volume Docker" badge={<DockerUsageBadge inUse={Boolean(volume.in_use)} count={volume.container_count}/>}/>
    <div className="flex shrink-0 flex-wrap gap-2 border-b border-whx-border-soft bg-whx-surface px-4 py-2 [&>button]:!inline-flex [&>button]:!min-h-8 [&>button]:!items-center [&>button]:!gap-1.5 [&>button]:!rounded-md [&>button]:!border [&>button]:!border-whx-border [&>button:not([data-docker-logs-action])]:!bg-whx-control [&>button]:!px-2.5 [&>button]:!py-1.5 [&>button]:!text-whx-label [&>button:not([data-docker-logs-action])]:!text-whx-soft [&>button:hover]:!bg-whx-hover [&>button:disabled]:!opacity-40" role="toolbar" aria-label={`Ações do volume ${volume.name}`}>
      <button type="button" className="danger" disabled={Boolean(volume.in_use) || resourceBusy} onClick={onRemove}><Icon name="trash" size={12}/> Eliminar volume</button>
    </div>
    <div className="grid gap-0 px-4 py-3">
      <DockerFact label="Nome" value={volume.name}/>
      <DockerFact label="Driver" value={volume.driver || 'Não reportado'}/>
      <DockerFact label="Scope" value={volume.scope || 'Não reportado'}/>
      <DockerFact label="Mountpoint" value={volume.mountpoint || 'Não reportado'}/>
      <DockerFact label="Utilização" value={dockerUsageDescription(Boolean(volume.in_use), volume.container_count)}/>
    </div>
  </>
}

export function DockerNetworkDetail({ network, resourceBusy, onRemove }: { network: DockerNetwork; resourceBusy: boolean; onRemove: () => void }) {
  const builtIn = dockerNetworkBuiltIn(network)
  return <>
    <DockerDetailHeading icon="network" title={network.name} subtitle="Rede Docker" badge={<DockerUsageBadge inUse={Boolean(network.in_use)} count={network.container_count}/>}/>
    <div className="flex shrink-0 flex-wrap gap-2 border-b border-whx-border-soft bg-whx-surface px-4 py-2 [&>button]:!inline-flex [&>button]:!min-h-8 [&>button]:!items-center [&>button]:!gap-1.5 [&>button]:!rounded-md [&>button]:!border [&>button]:!border-whx-border [&>button:not([data-docker-logs-action])]:!bg-whx-control [&>button]:!px-2.5 [&>button]:!py-1.5 [&>button]:!text-whx-label [&>button:not([data-docker-logs-action])]:!text-whx-soft [&>button:hover]:!bg-whx-hover [&>button:disabled]:!opacity-40" role="toolbar" aria-label={`Ações da rede ${network.name}`}>
      <button type="button" className="danger" disabled={Boolean(network.in_use) || builtIn || resourceBusy} onClick={onRemove}><Icon name="trash" size={12}/> Eliminar rede</button>
    </div>
    <div className="grid gap-0 px-4 py-3">
      <DockerFact label="Nome" value={network.name}/>
      <DockerFact label="Network ID" value={network.id || 'Não reportado'}/>
      <DockerFact label="Driver" value={network.driver || 'Não reportado'}/>
      <DockerFact label="Scope" value={network.scope || 'Não reportado'}/>
      <DockerFact label="Rede interna" value={network.internal ? 'Sim' : 'Não'}/>
      <DockerFact label="Sistema" value={builtIn ? 'Rede Docker integrada' : 'Rede criada pelo utilizador/Compose'}/>
      <DockerFact label="Utilização" value={dockerUsageDescription(Boolean(network.in_use), network.container_count)}/>
    </div>
  </>
}
