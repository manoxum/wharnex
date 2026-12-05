import { useMemo, useState, type FormEvent } from 'react'
import { Button, Field, Input } from '../../../../presentation/workbench'
import { Icon } from '../../../../presentation/chrome/Icon'
import { ComposerRichEditor } from '../../../../chat/composer/ComposerRichEditor'
import { ComposerPlanFirstControl, ComposerRequestControls } from '../../../../chat/composer/ComposerRequestControls'
import { removeDirective } from '../../../../../lib/chat/composer/composerDirectives'
import { DEFAULT_BOOTSTRAP_LAUNCH_OPTIONS, type BootstrapLaunchOptions } from '../../../../../lib/chat/history/workspaceMemory'
import { LocationField } from './LocationField'

type Props = { parent: string; onBrowse: () => void; busy: boolean; onCreate: (parent: string, name: string) => Promise<void>; onBootstrap?: (parent: string, name: string, prompt: string, options: BootstrapLaunchOptions) => Promise<void> }
export function CreateProject({ parent, onBrowse, busy, onCreate, onBootstrap }: Props) {
  const [name, setName] = useState('')
  const [briefing, setBriefing] = useState('')
  const [withBrief, setWithBrief] = useState(false)
  const [options, setOptions] = useState<BootstrapLaunchOptions>(() => ({ ...DEFAULT_BOOTSTRAP_LAUNCH_OPTIONS, artifacts: { ...DEFAULT_BOOTSTRAP_LAUNCH_OPTIONS.artifacts } }))
  const suggested = useMemo(() => projectSlug(briefing), [briefing])
  const projectName = name.trim() || (withBrief ? suggested : '')
  const valid = Boolean(parent && projectName && !/[\\/]/.test(projectName) && projectName !== '.' && projectName !== '..' && !projectName.startsWith('-'))
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid || busy) return
    if (withBrief && briefing.trim() && onBootstrap) await onBootstrap(parent, projectName, buildBootstrapPrompt(briefing), options)
    else if (!withBrief) await onCreate(parent, projectName)
  }
  return <form onSubmit={event => void submit(event)} className="grid gap-5 p-5 sm:p-6">
    <div className="grid gap-1"><strong className="text-whx-body font-semibold">Create a project</strong><p className="!m-0 text-whx-label text-whx-faint">Set the name and location. Your local Git repository is included.</p></div>
    <Field label="Project name"><Input className="!h-10 !min-h-10" autoFocus aria-label="Project name" value={name} placeholder={withBrief ? suggested : 'my-project'} onChange={event => setName(event.target.value)} disabled={busy} autoComplete="off"/></Field>
    <LocationField value={parent} onBrowse={onBrowse} busy={busy}/>
    {onBootstrap && <div className="grid gap-3 border-t border-whx-border-soft pt-4"><label className="flex items-center gap-2 text-whx-label"><input type="checkbox" checked={withBrief} disabled={busy} onChange={event => setWithBrief(event.target.checked)}/>Start with an idea</label>
      {withBrief && <div className="grid gap-3">
        <div className="min-h-32 overflow-hidden rounded-lg border border-whx-border bg-whx-control [&_.ql-editor]:!min-h-32 [&_.ql-editor]:!p-3 [&_.ql-editor]:!text-whx-label">
          <ComposerRichEditor value={briefing} onChange={setBriefing} onClickDirective={() => undefined} onConfigureDirective={() => undefined} onRemoveDirective={directive => setBriefing(current => removeDirective(current, directive))} placeholder="Describe what you want to build…" ariaLabel="Project brief" disabled={busy}/>
        </div>
        <details className="rounded-lg border border-whx-border-soft bg-whx-side p-3"><summary className="cursor-pointer text-whx-caption text-whx-soft">Build options</summary><div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-whx-caption"><input type="checkbox" checked={options.artifacts.context} onChange={event => setOptions(current => ({ ...current, artifacts: { ...current.artifacts, context: event.target.checked } }))}/>Include project context</label>
          <ComposerRequestControls automationMode={options.automationMode} effortLevel={options.effortLevel} reasoningEffort={options.reasoningEffort} contextMode={options.contextMode} chatTransportMode={options.chatTransportMode} busy={busy}
            onAutomationMode={automationMode => setOptions(current => ({ ...current, automationMode }))} onEffortLevel={effortLevel => setOptions(current => ({ ...current, effortLevel }))} onReasoningEffort={reasoningEffort => setOptions(current => ({ ...current, reasoningEffort }))} onContextMode={contextMode => setOptions(current => ({ ...current, contextMode }))} onChatTransportMode={chatTransportMode => setOptions(current => ({ ...current, chatTransportMode }))}/>
          <ComposerPlanFirstControl requestMode={options.requestMode} onRequestMode={requestMode => setOptions(current => ({ ...current, requestMode }))}/>
        </div></details>
      </div>}
    </div>}
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-whx-border-soft pt-4"><span className="flex min-w-0 items-center gap-2 text-whx-caption text-whx-faint"><Icon name="git" size={14}/><span className="break-all">{parent && projectName ? `${parent}/${projectName}` : 'Choose a name and location'}</span></span><Button type="submit" tone="primary" icon="plus" disabled={busy || !valid || (withBrief && !briefing.trim())}>{busy ? 'Creating…' : withBrief ? 'Create & build' : 'Create project'}</Button></footer>
  </form>
}
function projectSlug(prompt: string) {
  const slug = prompt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(part => part.length > 2).slice(0, 4).join('-')
  return slug || 'new-project'
}
function buildBootstrapPrompt(prompt: string) {
  return `Crie e implemente este projeto do zero. Estruture a solução completa, escolha uma arquitetura coerente com o briefing, crie os ficheiros necessários e deixe uma primeira versão funcional e verificável. Preserve decisões úteis no próprio projeto e evite scaffolding desnecessário.\n\nBriefing inicial:\n${prompt.trim()}`
}
