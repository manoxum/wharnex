import { translate as uiText } from "../../../../lib/workspace/localization"
import type { DockerContainer, DockerContainerAction, DockerImage, DockerNetwork, DockerVolume } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { DockerDetailTabs } from '../DockerDetailTabs'
import { DockerCondition, dockerCondition, dockerConditionLabel } from '../presentation'
import { DockerLogsView } from './DockerLogsView'
import { DockerDetailHeading, DockerFact, DockerUsageBadge } from './ResourceChrome'
import { dockerNetworkBuiltIn, dockerUsageDescription } from './resourceModel'

export function DockerContainerDetail({ container, running, detailTab, logs, logsLoading, actionBusy, onRunAction, onOpenTerminal, onLoadLogs, onSelectTab, hasTerminal, onClose }: {
  onClose?: () => void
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
    <DockerDetailHeading onClose={onClose} icon="container" title={container.name} subtitle={container.image} badge={<DockerCondition state={condition}/>}/>
    <div data-container-detail-controls className="flex min-w-0 shrink-0 items-center border-b border-whx-border-soft bg-whx-surface">
      <DockerDetailTabs value={detailTab} onChange={(tab) => { if (tab === 'logs') void onLoadLogs(container); else onSelectTab(tab) }}/>
      <div className="ml-auto flex shrink-0 items-center gap-1 border-l border-whx-border-soft px-2 [&>button]:!grid [&>button]:!size-7 [&>button]:!min-h-7 [&>button]:!place-items-center [&>button]:!rounded-md [&>button]:!border-0 [&>button]:!bg-transparent [&>button]:!p-0 [&>button]:!text-whx-soft [&>button:hover]:!bg-whx-hover [&>button:disabled]:!opacity-40" role="toolbar" aria-label={`Ações de ${container.name}`}>
        <button type="button" aria-label={uiText(running ? 'Stop' : 'Start')} title={uiText(running ? 'Stop container' : 'Start container')} disabled={Boolean(actionBusy) || container.protected} onClick={() => void onRunAction(running ? 'stop' : 'start')}><Icon name={running ? 'pause' : 'play'} size={14}/></button>
        <button type="button" aria-label={uiText("Restart")} title={uiText("Restart container")} disabled={Boolean(actionBusy) || container.protected} onClick={() => void onRunAction('restart')}><Icon name="refresh" size={14}/></button>
        <button type="button" aria-label={uiText("Terminal")} title={uiText("Open container terminal")} disabled={!running || !hasTerminal} onClick={() => onOpenTerminal(container)}><Icon name="terminal" size={14}/></button>
      </div>
    </div>
    {container.protected ? <div className="mx-3 mt-2 flex items-start gap-2 rounded-md border border-whx-warning/25 bg-whx-warning/5 p-2 text-whx-caption leading-relaxed text-whx-warning [&>svg]:shrink-0"><Icon name="shield" size={12}/><span>{uiText("Este é o backend que serve o Wharnex. Start/Stop/Restart e Compose Down ficam bloqueados para não cortar a própria operação em curso.")}</span></div> : null}
    {detailTab === 'overview' ? <div className="grid gap-0 px-3 py-2">
      <DockerFact label={uiText("Container ID")} value={container.id}/>
      <DockerFact label={uiText("Condição")} value={dockerConditionLabel(condition)}/>
      <DockerFact label={uiText("Estado Docker")} value={container.status || container.state}/>
      <DockerFact label={uiText("Compose")} value={container.compose_project ? `${container.compose_project}${container.compose_service ? ` / ${container.compose_service}` : ''}` : uiText('Container independente')}/>
      <DockerFact label={uiText("Imagem")} value={container.image}/>
      <DockerFact label={uiText("Portas")} value={container.ports || uiText('Sem portas publicadas')}/>
      <DockerFact label={uiText("Redes")} value={container.networks || uiText('Sem rede reportada')}/>
      {container.error ? <DockerFact label={uiText("Erro")} value={container.error}/> : null}
      {container.exit_code ? <DockerFact label={uiText("Exit code")} value={String(container.exit_code)}/> : null}
    </div> : <DockerLogsView key={container.id} logs={logs} logsLoading={logsLoading} onRefresh={() => void onLoadLogs(container)}/>}
  </>
}

export function DockerImageDetail({ image, onClose }: { image: DockerImage; onClose?: () => void }) {
  const name = `${image.repository}:${image.tag}`
  return <>
    <DockerDetailHeading onClose={onClose} icon="image" title={name} subtitle="Imagem Docker" badge={<DockerUsageBadge inUse={Boolean(image.in_use)} count={image.container_count}/>}/>
    <div className="grid gap-0 px-3 py-2">
      <DockerFact label={uiText("Repository")} value={image.repository || '<none>'}/>
      <DockerFact label={uiText("Tag")} value={image.tag || '<none>'}/>
      <DockerFact label={uiText("Image ID")} value={image.id}/>
      <DockerFact label={uiText("Tamanho")} value={image.size || uiText('Não reportado')}/>
      <DockerFact label={uiText("Criada")} value={image.created_since || uiText('Não reportado')}/>
      <DockerFact label={uiText("Utilização")} value={dockerUsageDescription(Boolean(image.in_use), image.container_count)}/>
    </div>
  </>
}

export function DockerVolumeDetail({ volume, resourceBusy, onRemove, onClose }: { volume: DockerVolume; resourceBusy: boolean; onRemove: () => void; onClose?: () => void }) {
  return <>
    <DockerDetailHeading onClose={onClose} icon="database" title={volume.name} subtitle="Volume Docker" badge={<DockerUsageBadge inUse={Boolean(volume.in_use)} count={volume.container_count}/>}/>
    <div className="flex shrink-0 flex-wrap gap-2 border-b border-whx-border-soft bg-whx-surface px-4 py-2 [&>button]:!inline-flex [&>button]:!min-h-7 [&>button]:!items-center [&>button]:!gap-1.5 [&>button]:!rounded-md [&>button]:!border [&>button]:!border-whx-border [&>button:not([data-docker-logs-action])]:!bg-whx-control [&>button]:!px-2.5 [&>button]:!py-1.5 [&>button]:!text-whx-label [&>button:not([data-docker-logs-action])]:!text-whx-soft [&>button:hover]:!bg-whx-hover [&>button:disabled]:!opacity-40" role="toolbar" aria-label={`Ações do volume ${volume.name}`}>
      <button type="button" className="danger" disabled={Boolean(volume.in_use) || resourceBusy} onClick={onRemove}><Icon name="trash" size={12}/> {uiText("Eliminar volume")}</button>
    </div>
    <div className="grid gap-0 px-3 py-2">
      <DockerFact label={uiText("Nome")} value={volume.name}/>
      <DockerFact label={uiText("Driver")} value={volume.driver || uiText('Não reportado')}/>
      <DockerFact label={uiText("Scope")} value={volume.scope || uiText('Não reportado')}/>
      <DockerFact label={uiText("Mountpoint")} value={volume.mountpoint || uiText('Não reportado')}/>
      <DockerFact label={uiText("Utilização")} value={dockerUsageDescription(Boolean(volume.in_use), volume.container_count)}/>
    </div>
  </>
}

export function DockerNetworkDetail({ network, resourceBusy, onRemove, onClose }: { network: DockerNetwork; resourceBusy: boolean; onRemove: () => void; onClose?: () => void }) {
  const builtIn = dockerNetworkBuiltIn(network)
  return <>
    <DockerDetailHeading onClose={onClose} icon="network" title={network.name} subtitle="Rede Docker" badge={<DockerUsageBadge inUse={Boolean(network.in_use)} count={network.container_count}/>}/>
    <div className="flex shrink-0 flex-wrap gap-2 border-b border-whx-border-soft bg-whx-surface px-4 py-2 [&>button]:!inline-flex [&>button]:!min-h-7 [&>button]:!items-center [&>button]:!gap-1.5 [&>button]:!rounded-md [&>button]:!border [&>button]:!border-whx-border [&>button:not([data-docker-logs-action])]:!bg-whx-control [&>button]:!px-2.5 [&>button]:!py-1.5 [&>button]:!text-whx-label [&>button:not([data-docker-logs-action])]:!text-whx-soft [&>button:hover]:!bg-whx-hover [&>button:disabled]:!opacity-40" role="toolbar" aria-label={`Ações da rede ${network.name}`}>
      <button type="button" className="danger" disabled={Boolean(network.in_use) || builtIn || resourceBusy} onClick={onRemove}><Icon name="trash" size={12}/> {uiText("Eliminar rede")}</button>
    </div>
    <div className="grid gap-0 px-3 py-2">
      <DockerFact label={uiText("Nome")} value={network.name}/>
      <DockerFact label={uiText("Network ID")} value={network.id || uiText('Não reportado')}/>
      <DockerFact label={uiText("Driver")} value={network.driver || uiText('Não reportado')}/>
      <DockerFact label={uiText("Scope")} value={network.scope || uiText('Não reportado')}/>
      <DockerFact label={uiText("Rede interna")} value={network.internal ? uiText('Sim') : uiText('Não')}/>
      <DockerFact label={uiText("Sistema")} value={builtIn ? uiText('Rede Docker integrada') : uiText('Rede criada pelo utilizador/Compose')}/>
      <DockerFact label={uiText("Utilização")} value={dockerUsageDescription(Boolean(network.in_use), network.container_count)}/>
    </div>
  </>
}
