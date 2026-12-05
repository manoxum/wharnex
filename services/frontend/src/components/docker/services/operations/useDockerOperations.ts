import { useState } from 'react'
import type { DockerComposeProject, DockerContainer, DockerContainerAction, DockerResourceKind } from '../../../../types'
import { api } from '../../../../lib/transport/http/api'
import { confirmDialog } from '../../../../lib/desktop/bridge/appDialog'

type Props = {
  sessionId: string; selectedContainer?: DockerContainer; detailTab: 'overview' | 'logs'
  refresh: (showBusy?: boolean) => Promise<void>
  loadLogs: (container?: DockerContainer) => Promise<void>
  onError: (message: string) => void
}
export function useDockerOperations({ sessionId, selectedContainer, detailTab, refresh, loadLogs, onError }: Props) {
  const [actionBusy, setActionBusy] = useState<DockerContainerAction | ''>('')
  const [composeBusy, setComposeBusy] = useState('')
  const [resourceBusy, setResourceBusy] = useState('')
  async function runAction(action: DockerContainerAction) {
    if (!selectedContainer || selectedContainer.protected) return
    if (action === 'stop' || action === 'restart') {
      const confirmed = await confirmDialog({
        title: action === 'stop' ? `Parar ${selectedContainer.name}` : `Reiniciar ${selectedContainer.name}`,
        message: action === 'stop' ? 'O serviço ficará indisponível até ser iniciado novamente.' : 'O container será interrompido e iniciado novamente.',
        tone: action === 'stop' ? 'warning' : 'neutral',
        confirmLabel: action === 'stop' ? 'Parar container' : 'Reiniciar',
      })
      if (!confirmed) return
    }
    setActionBusy(action)
    try {
      await api.dockerContainerAction(sessionId, selectedContainer.id, action)
      await refresh(false)
      if (detailTab === 'logs') await loadLogs(selectedContainer)
    } catch (error) {
      onError(error instanceof Error ? error.message : `Não foi possível ${action} o container`)
    } finally {
      setActionBusy('')
    }
  }

  async function runComposeRedeploy(project: DockerComposeProject) {
    if (project.protected || !project.redeploy_available) return
    const confirmed = await confirmDialog({
      title: `Redeploy · ${project.name}`,
      message: 'Os containers deste Compose serão recriados com a configuração atual. Pode existir uma breve indisponibilidade; a ação reutiliza a configuração Compose e não adiciona uma etapa explícita de pull ou build.',
      tone: 'neutral',
      confirmLabel: 'Fazer redeploy',
    })
    if (!confirmed) return
    setComposeBusy(project.name)
    try {
      await api.dockerComposeRedeploy(sessionId, project.name)
      await refresh(false)
    } catch (error) {
      onError(error instanceof Error ? error.message : `Não foi possível fazer redeploy de ${project.name}`)
    } finally {
      setComposeBusy('')
    }
  }

  async function runComposeDown(project: DockerComposeProject) {
    if (project.protected) return
    const confirmed = await confirmDialog({
      title: `Docker Compose Down · ${project.name}`,
      message: `Vai parar e remover ${project.container_count} container(s) deste Compose e remover as redes criadas pelo projeto. Volumes são preservados.`,
      tone: 'warning',
      confirmLabel: 'Executar Compose Down',
    })
    if (!confirmed) return
    setComposeBusy(project.name)
    try {
      await api.dockerComposeDown(sessionId, project.name)
      await refresh(false)
    } catch (error) {
      onError(error instanceof Error ? error.message : `Não foi possível executar Compose Down em ${project.name}`)
    } finally {
      setComposeBusy('')
    }
  }

  async function removeResource(kind: DockerResourceKind, name: string, inUse: boolean) {
    if (inUse) return
    const label = kind === 'volume' ? 'volume' : 'rede'
    const confirmed = await confirmDialog({
      title: `Eliminar ${label} · ${name}`,
      message: `Esta ação elimina definitivamente ${label === 'volume' ? 'o volume e os dados armazenados nele' : 'a rede Docker'}.`,
      tone: 'warning',
      confirmLabel: `Eliminar ${label}`,
    })
    if (!confirmed) return
    const busyKey = `${kind}:${name}`
    setResourceBusy(busyKey)
    try {
      await api.dockerResourceRemove(sessionId, kind, name)
      await refresh(false)
    } catch (error) {
      onError(error instanceof Error ? error.message : `Não foi possível eliminar ${label}`)
    } finally {
      setResourceBusy('')
    }
  }

  return { actionBusy, composeBusy, resourceBusy, runAction, runComposeRedeploy, runComposeDown, removeResource }
}
