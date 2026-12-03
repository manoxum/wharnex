import type { ComponentProps, CSSProperties } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'
import { ComposerFrame } from './ComposerFrame'

/** Stable per-project hue; chroma and lightness stay low so the tint follows the active theme instead of replacing it. */
function projectHue(projectPath: string) {
  let hash = 2166136261
  for (let index = 0; index < projectPath.length; index += 1) hash = Math.imul(hash ^ projectPath.charCodeAt(index), 16777619)
  return (hash >>> 0) % 360
}
const badge = 'composer-project-attention pointer-events-none flex min-h-[25px] min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,oklch(0.62_0.1_var(--composer-project-hue))_45%,var(--theme-border))] bg-[color-mix(in_srgb,var(--theme-elevated)_88%,oklch(0.62_0.1_var(--composer-project-hue))_12%)] px-[9px] py-1 text-[length:calc(9.2px*var(--ui-font-scale))] leading-snug text-whx-soft shadow-[0_5px_16px_color-mix(in_srgb,var(--theme-shadow)_46%,transparent)]'
const name = 'min-w-0 break-all font-extrabold bg-[linear-gradient(90deg,var(--composer-project-name-warm)_0%,var(--composer-project-name-hot)_50%,var(--composer-project-name-warm)_100%)] bg-[length:220%_100%] bg-clip-text text-transparent [-webkit-text-fill-color:transparent] animate-[composer-project-name-sweep_1.25s_ease-in-out_infinite_alternate] motion-reduce:animate-none motion-reduce:bg-[position:50%_50%]'

/** Project identity stays inside the clipped panel and never enters the draft. */
export function ComposerProjectFrame({ projectPath, empty, typing, children, className = '', ...frame }: ComponentProps<typeof ComposerFrame> & {
  projectPath: string; empty: boolean; typing: boolean
}) {
  const projectName = projectPath.replace(/\\/g, '/').split('/').filter(Boolean).at(-1) || projectPath
  return <ComposerFrame {...frame} style={{ '--composer-project-hue': projectHue(projectPath) } as CSSProperties} className={`${typing ? 'composer-typing-attention' : ''} ${className} !overflow-visible [--composer-surface:color-mix(in_srgb,oklch(0.62_0.1_var(--composer-project-hue))_9%,var(--theme-surface))] [&:not(:focus-within)]:border-[color-mix(in_srgb,oklch(0.62_0.1_var(--composer-project-hue))_28%,var(--theme-border))] [&[data-collapsed=true]>.composer-project-identity]:hidden [&[data-collapsed=true]>.composer-project-watermark]:hidden`}>
    <div className="composer-project-identity pointer-events-none absolute top-0 left-3 z-10 flex h-0 max-w-[calc(100%-1.5rem)] items-center">
      {typing && <span className={badge} role="status" aria-live="polite" aria-label={`Projeto ativo: ${projectName}`}>
        <span className="shrink-0 text-whx-accent"><Icon name="workspace" size={11}/></span>
        <span className="shrink-0 text-whx-faint">A escrever em</span>
        <strong className={name} title={projectPath}>{projectName}</strong>
      </span>}
    </div>
    {empty && <div aria-hidden="true" className="composer-project-watermark pointer-events-none absolute inset-x-4 top-3 bottom-[78px] flex select-none items-center justify-center overflow-hidden">
      <span className="max-w-full break-all text-center text-[length:calc(28px*var(--ui-font-scale))] leading-tight font-extrabold text-whx-accent/20">{projectName}</span>
    </div>}
    {children}
  </ComposerFrame>
}
