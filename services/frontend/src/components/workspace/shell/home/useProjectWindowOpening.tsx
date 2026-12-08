import { useRef, useState } from 'react'
import { useTranslation } from '../../../../lib/workspace/localization'
import { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { projectDisplayName } from '../../../../lib/project/context'
import { rememberOpenedProject } from '../../../../lib/project/context/projectBindings'
import { readRememberedProjectOpen, rememberProjectOpen } from '../../../../lib/workspace/preferences/projectOpenPreference'
import { ConfirmationDialog } from '../../../presentation/dialogs'

type Decide = (projectPath: string) => Promise<boolean | undefined>
type Decision = { projectPath: string; resolve: (replaceCurrent?: boolean) => void }

export function useProjectWindowOpening({
  activeProject, onActivate, onBind, onRemember, onError,
}: {
  activeProject: string
  onActivate: (path: string) => void
  onBind: (path: string) => Promise<boolean>
  onRemember: (path: string) => void
  onError: (reason: unknown) => void
}) {
  const t = useTranslation()
  const [decision, setDecision] = useState<Decision>()
  const pending = useRef<Decision>(undefined)
  const [dontAsk, setDontAsk] = useState(false)

  const decide: Decide = (projectPath) => {
    if (pending.current) return Promise.resolve(undefined)
    const remembered = readRememberedProjectOpen()
    if (remembered !== undefined) return Promise.resolve(remembered)
    setDontAsk(false)
    return new Promise(resolve => {
      pending.current = { projectPath, resolve }
      setDecision(pending.current)
    })
  }

  function settle(replaceCurrent?: boolean) {
    if (replaceCurrent !== undefined && dontAsk) rememberProjectOpen(replaceCurrent)
    const current = pending.current
    pending.current = undefined
    setDecision(undefined)
    current?.resolve(replaceCurrent)
  }

  async function open(projectPath: string) {
    const target = projectPath.trim()
    if (!target) return
    const bridge = desktopBridge()
    if (!bridge) { await onBind(target); return }
    try {
      const snapshot = await bridge.windows.projects()
      const existing = snapshot.items.find(item => item.projectPath === target)
      if (existing?.windowId === snapshot.currentWindowId) { onActivate(target); return }
      if (existing) { await bridge.windows.focusProject(target); return }
      const replaceCurrent = activeProject ? await decide(target) : false
      if (replaceCurrent === undefined) return
      const result = await bridge.windows.open({ projectPath: target, replaceCurrent })
      if (!result.ok) throw new Error(t('Não foi possível abrir a janela do projeto.'))
      onRemember(target)
      void rememberOpenedProject(target).catch(() => undefined)
    } catch (reason) { onError(reason) }
  }

  async function browse() {
    try {
      const picked = await desktopBridge()?.projects.pickDirectory({ title: t('Abrir projeto') })
      if (picked?.path && !picked.cancelled) await open(picked.path)
    } catch (reason) { onError(reason) }
  }

  const dialog = decision && <ConfirmationDialog
    compact
    title={t('Abrir projeto')}
    description={projectDisplayName(decision.projectPath)}
    icon="folder"
    onCancel={() => settle()}
    initialAction={1}
    children={<label className="flex cursor-pointer items-center gap-2 text-whx-caption text-whx-soft"><input type="checkbox" className="!m-0 !size-3.5 !min-h-0 !min-w-0 !shrink-0 !p-0 accent-whx-primary" checked={dontAsk} onChange={(event) => setDontAsk(event.target.checked)}/>{t('Não perguntar novamente')}</label>}
    actions={[
      { label: t('Substituir a janela atual'), description: t('Fecha a janela atual e as vistas dos projetos vinculados.'), run: () => settle(true) },
      { label: t('Abrir numa nova janela'), description: t('Mantém a janela atual aberta.'), run: () => settle(false) },
    ]}
  />

  return { open, browse, decide, dialog }
}
