import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ComponentPropsWithRef } from 'react'
import { projectDisplayName } from '../../../../lib/project/context'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { COMPOSER_EDITOR_LAYOUT_CLASS } from '../composerLayout'

const projectNameStyle = 'font-semibold bg-[linear-gradient(100deg,color-mix(in_srgb,var(--theme-accent)_70%,var(--theme-text-soft)),color-mix(in_srgb,oklch(0.62_0.12_var(--composer-project-hue))_58%,var(--theme-text-soft)))] bg-clip-text text-transparent [-webkit-text-fill-color:transparent]'

export function ComposerEditorSurface({ projectPath, showProject, children, ...surface }: Pick<ComponentPropsWithRef<'div'>, 'children' | 'ref' | 'onPointerDown'> & {
  projectPath: string; showProject: boolean
}) {
  const compact = useEditorAssistant()
  const size = compact
    ? 'text-[length:clamp(12px,min(3cqw,18cqh),18px)]'
    : 'text-[length:clamp(12px,min(3cqw,20cqh),24px)]'

  return <div {...surface} className={COMPOSER_EDITOR_LAYOUT_CLASS}>
    {showProject && <div aria-hidden="true" className="composer-project-watermark pointer-events-none absolute inset-x-4 inset-y-0 z-[1] flex select-none items-center justify-center overflow-hidden [container-type:size]">
      <p className={`m-0 max-w-full text-center text-balance wrap-anywhere font-light leading-[1.12] tracking-tight text-whx-soft/65 ${size}`}>
        {uiText('Trabalhando em')} <strong className={projectNameStyle}>{projectDisplayName(projectPath)}</strong>…
      </p>
    </div>}
    {children}
  </div>
}
