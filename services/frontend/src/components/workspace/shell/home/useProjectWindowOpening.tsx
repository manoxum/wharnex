import { useRef, useState } from 'react'
import { useTranslation } from '../../../../lib/workspace/localization'
import { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { projectDisplayName } from '../../../../lib/project/context'
import { rememberOpenedProject } from '../../../../lib/project/context/projectBindings'
import { loadProjectOpeningPreference, saveProjectOpeningPreference, type ProjectOpeningChoice } from '../../../../lib/workspace/preferences/projectOpening'
import { ConfirmationDialog } from '../../../presentation/dialogs'

type Decide = (projectPath: string) => Promise<ProjectOpeningChoice | undefined>
type Decision = { projectPath: string; resolve: (choice?: ProjectOpeningChoice) => void }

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
  const [rememberChoice, setRememberChoice] = useState(false)
  const pending = useRef<Decision>(undefined)

  const decide: Decide = (projectPath) => {
    if (pending.current) return Promise.resolve(undefined)
    const preference = loadProjectOpeningPreference()
    if (preference !== 'ask') return Promise.resolve({ replaceCurrent: preference === 'replace', remember: false })
    return new Promise(resolve => {
      pending.current = { projectPath, resolve }
      setRememberChoice(false)
      setDecision(pending.current)
    })
  }

  function settle(replaceCurrent?: boolean) {
    const current = pending.current
    pending.current = undefined
    setDecision(undefined)
    setRememberChoice(false)
    current?.resolve(replaceCurrent === undefined ? undefined : { replaceCurrent, remember: rememberChoice })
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
      const choice = activeProject ? await decide(target) : { replaceCurrent: false, remember: false }
      if (!choice) return
      const result = await bridge.windows.open({ projectPath: target, replaceCurrent: choice.replaceCurrent })
      if (!result.ok) throw new Error(t('Não foi possível abrir a janela do projeto.'))
      if (choice.remember) saveProjectOpeningPreference(choice.replaceCurrent ? 'replace' : 'new-window')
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
    footerAccessory={<button type="button" role="switch" aria-checked={rememberChoice} aria-label={t('Usar esta opção como predefinição')} title={t('Pode alterar esta escolha em Definições → Workspace.')} onClick={() => setRememberChoice(!rememberChoice)} className="!flex !min-h-6 !items-center !gap-2 !rounded !border-0 !bg-transparent !p-0 !text-whx-caption !text-whx-faint hover:!text-whx-text focus-visible:!outline focus-visible:!outline-1 focus-visible:!outline-whx-focus">
      <span aria-hidden="true" className={`relative h-3.5 w-6 rounded-full border transition-colors ${rememberChoice ? 'border-whx-primary bg-whx-primary' : 'border-whx-border bg-whx-control'}`}><span className={`absolute left-0 top-0.5 size-2 rounded-full bg-whx-text transition-transform ${rememberChoice ? 'translate-x-3' : 'translate-x-0.5'}`}/></span>
      {t('Memorizar escolha')}
    </button>}
    actions={[
      { label: t('Substituir a janela atual'), description: t('Fecha a janela atual e as vistas dos projetos vinculados.'), run: () => settle(true) },
      { label: t('Abrir numa nova janela'), description: t('Mantém a janela atual aberta.'), run: () => settle(false) },
    ]}
  />

  return { open, browse, decide, dialog }
}
