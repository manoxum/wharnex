import type { ComponentProps } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'
import { ComposerFrame } from './ComposerFrame'

const badge = 'composer-project-attention pointer-events-none flex min-h-[25px] min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--theme-accent)_42%,var(--theme-border))] bg-[color-mix(in_srgb,var(--theme-elevated)_90%,var(--theme-accent)_10%)] px-[9px] py-1 text-[length:calc(9.2px*var(--ui-font-scale))] leading-snug text-whx-soft shadow-[0_5px_16px_color-mix(in_srgb,var(--theme-shadow)_46%,transparent)]'
const name = 'min-w-0 break-all font-extrabold bg-[linear-gradient(90deg,var(--composer-project-name-warm)_0%,var(--composer-project-name-hot)_50%,var(--composer-project-name-warm)_100%)] bg-[length:220%_100%] bg-clip-text text-transparent [-webkit-text-fill-color:transparent] animate-[composer-project-name-sweep_1.25s_ease-in-out_infinite_alternate] motion-reduce:animate-none motion-reduce:bg-[position:50%_50%]'

/** Project identity stays inside the clipped panel and never enters the draft. */
export function ComposerProjectFrame({ projectPath, empty, typing, children, className = '', ...frame }: ComponentProps<typeof ComposerFrame> & {
  projectPath: string; empty: boolean; typing: boolean
}) {
  const projectName = projectPath.replace(/\\/g, '/').split('/').filter(Boolean).at(-1) || projectPath
  return <ComposerFrame {...frame} className={`${typing ? 'composer-typing-attention' : ''} ${className} [--composer-surface:color-mix(in_srgb,var(--theme-accent)_10%,var(--theme-surface))] [&[data-collapsed=true]>.composer-project-identity]:hidden [&[data-collapsed=true]>.composer-project-watermark]:hidden`}>
    <div className="composer-project-identity flex min-h-[37px] shrink-0 justify-end px-3 pt-1.5 pb-1">
      {typing && <span className={badge} role="status" aria-live="polite" aria-label={`Projeto ativo: ${projectName}`}>
        <span className="shrink-0 text-whx-accent"><Icon name="workspace" size={11}/></span>
        <span className="shrink-0 text-whx-faint">A escrever em</span>
        <strong className={name} title={projectPath}>{projectName}</strong>
      </span>}
    </div>
    {empty && <div aria-hidden="true" className="composer-project-watermark pointer-events-none absolute inset-x-4 top-[42px] bottom-[78px] flex select-none items-center justify-center overflow-hidden">
      <span className="max-w-full break-all text-center text-[length:calc(28px*var(--ui-font-scale))] leading-tight font-extrabold text-whx-accent/20">{projectName}</span>
    </div>}
    {children}
  </ComposerFrame>
}
