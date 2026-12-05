import { stableProjectHue } from '../../../../lib/project'
import type { ComponentProps, CSSProperties } from 'react'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { Icon } from '../../../presentation/chrome/Icon'
import { ComposerFrame } from './ComposerFrame'

const badge = 'composer-project-attention pointer-events-none flex min-h-[20px] min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,oklch(0.62_0.1_var(--composer-project-hue))_45%,var(--theme-border))] bg-[color-mix(in_srgb,var(--theme-elevated)_88%,oklch(0.62_0.1_var(--composer-project-hue))_12%)] px-[9px] py-0.5 text-[length:calc(9.2px*var(--ui-font-scale))] leading-snug text-whx-soft shadow-[0_5px_16px_color-mix(in_srgb,var(--theme-shadow)_46%,transparent)]'
const name = 'min-w-0 break-all font-extrabold bg-[linear-gradient(90deg,var(--composer-project-name-warm)_0%,var(--composer-project-name-hot)_50%,var(--composer-project-name-warm)_100%)] bg-[length:220%_100%] bg-clip-text text-transparent [-webkit-text-fill-color:transparent] animate-[composer-project-name-sweep_1.25s_ease-in-out_infinite_alternate] motion-reduce:animate-none motion-reduce:bg-[position:50%_50%]'

/** Project identity stays inside the clipped panel and never enters the draft. */
export function ComposerProjectFrame({ projectPath, empty, typing, children, className = '', ...frame }: ComponentProps<typeof ComposerFrame> & {
  projectPath: string; empty: boolean; typing: boolean
}) {
  const compact = useEditorAssistant()
  const projectName = projectPath.replace(/\\/g, '/').split('/').filter(Boolean).at(-1) || projectPath
  return <ComposerFrame {...frame} style={{ '--composer-project-hue': stableProjectHue(projectPath) } as CSSProperties} className={`${typing ? 'composer-typing-attention' : ''} ${className} [--composer-surface:color-mix(in_srgb,oklch(0.62_0.12_var(--composer-project-hue))_16%,var(--theme-surface))] [&:not(:focus-within)]:border-[color-mix(in_srgb,oklch(0.62_0.12_var(--composer-project-hue))_45%,var(--theme-border))]! [&[data-collapsed=true]>.composer-project-identity]:hidden [&[data-collapsed=true]>.composer-project-watermark]:hidden`}>
    {(!compact || typing) && <div className={`composer-project-identity pointer-events-none flex h-6 shrink-0 items-center px-3 pt-1 ${compact ? 'justify-end' : 'justify-start'}`}>
      {typing && <span className={badge} role="status" aria-live="polite" aria-label={`Projeto ativo: ${projectName}`}>
        <span className="shrink-0 text-whx-accent"><Icon name="workspace" size={11}/></span>
        <span className="shrink-0 text-whx-faint">A escrever em</span>
        <strong className={name} title={projectPath}>{projectName}</strong>
      </span>}
    </div>}
    {empty && compact && <div aria-hidden="true" className={`composer-project-watermark pointer-events-none absolute top-2 right-3.5 max-w-[45%] select-none overflow-hidden ${typing ? 'invisible' : ''}`}>
      <span className="block truncate text-right text-whx-caption leading-tight font-medium text-whx-faint/65">{projectName}</span>
    </div>}
    {empty && !compact && <div aria-hidden="true" className="composer-project-watermark pointer-events-none absolute inset-x-4 top-8 bottom-[78px] flex select-none items-center justify-center overflow-hidden">
      <span className="max-w-full break-all text-center text-[length:calc(28px*var(--ui-font-scale))] leading-tight font-extrabold text-whx-accent/20">{projectName}</span>
    </div>}
    {children}
  </ComposerFrame>
}
