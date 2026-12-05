import { positionPopover } from '../../presentation/workbench/popoverPosition'
import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { directiveKindLabel, type ComposerDirective } from '../../../lib/chat/composer/composerDirectives'
import { Icon } from '../../presentation/chrome/Icon'
import { Button, IconButton } from '../../presentation/workbench'

export type DirectivePopoverAnchor = { left: number; top: number; bottom: number; width: number }

/**
 * The configuration surface for one directive, opened by clicking its chip —
 * in the composer's rich text (see `ComposerRichEditor`). Reference thumbnails
 * use dedicated source-aware viewers instead of this editing popover.
 *
 * A small anchored popover rather than a global modal: it is positioned from
 * the exact element that was clicked (`anchor`'s own `getBoundingClientRect()`,
 * the same technique `WorkspaceShell`'s project-window popover already uses),
 * flipping above its anchor when there is not enough room below, so it never
 * opens off-screen for a chip near the bottom of a tall composer.
 *
 * `file`/`ref`/`see` have nothing to configure beyond picking a different value
 * or removing the marker, so this popover — Edit/Remove plus a short status
 * line — already is their configuration surface. `attach` is the one kind with
 * real per-instance configuration (what an attached folder actually sends);
 * for it, `onEdit` opens the existing heavy `ComposerAttachmentPanel` modal
 * instead (see `ChatPanel.editDirective`), so this popover only relabels the
 * same action rather than duplicating that panel here.
 */
export function ComposerDirectiveConfigPopover({ directive, anchor, referenceAttached, seeTargetAvailable, onEdit, onRemove, onClose }: {
  directive: ComposerDirective
  anchor: DirectivePopoverAnchor
  referenceAttached?: (projectName: string) => boolean
  seeTargetAvailable?: (directive: ComposerDirective) => boolean
  onEdit: (directive: ComposerDirective) => void
  onRemove: (directive: ComposerDirective) => void
  onClose: () => void
}) {
  const popoverRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<ReturnType<typeof positionPopover>>()
  useLayoutEffect(() => {
    const update = () => {
      const panel = popoverRef.current
      if (!panel) return
      const rect = panel.getBoundingClientRect()
      setPosition(positionPopover({ ...anchor, right: anchor.left + anchor.width }, { width: rect.width || 288, height: rect.height || 180 }, { width: window.innerWidth, height: window.innerHeight }))
    }
    update(); window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [anchor])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && popoverRef.current?.contains(event.target)) return
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => { document.removeEventListener('keydown', onKeyDown); document.removeEventListener('pointerdown', onPointerDown) }
  }, [onClose])

  const rules = directive.rules
  const ruleCount = (rules?.include.length || 0) + (rules?.exclude.length || 0)
  const seeFound = directive.kind === 'see' ? seeTargetAvailable?.(directive) : undefined
  const style = position ? { left: position.left, top: position.top, maxHeight: position.maxHeight } : { visibility: 'hidden' as const }


  return <div
    ref={popoverRef} className="composer-directive-popover fixed z-[13030] grid overflow-y-auto w-72 max-w-[calc(100vw-24px)] gap-2.5 rounded-xl border border-whx-border bg-whx-elevated p-3 text-whx-text shadow-xl"
    style={style} role="dialog" aria-label={formatMessage('Configurar {kind}', { kind: uiText(directiveKindLabel(directive.kind)) })}
  >
    <header className="flex items-center gap-2 text-whx-faint">
      <Icon name={directive.kind === 'ref' ? 'workspace' : directive.kind === 'attach' ? 'folder' : directive.kind === 'todo' ? 'check' : 'file'} size={15}/>
      <span className="min-w-0 flex-1 text-whx-caption">{uiText(directiveKindLabel(directive.kind))}</span>
      <IconButton icon="close" label={uiText('Fechar')} className="!size-6 !min-h-6 !border-0 !bg-transparent !p-0" onClick={onClose}/>
    </header>
    <div className="composer-directive-popover-body grid gap-1.5 px-0.5 pb-1 text-whx-label leading-relaxed text-whx-text [overflow-wrap:anywhere] [&>span:first-child]:font-medium [&>span:not(:first-child)]:text-whx-caption [&>span:not(:first-child)]:text-whx-faint">
      {directive.kind === 'ref'
        ? <>
          <span>{directive.project}{directive.path ? `/${directive.path}` : ''}</span>
          <span>{referenceAttached?.(directive.project) === false ? uiText("Ainda não anexado — será trazido ao contexto ao enviar") : uiText("Contexto já anexado")}</span>
        </>
        : <span>{directive.path || directive.value}</span>}
      {directive.kind === 'attach' && <span>{rules?.autoExclude === false ? uiText("Reconhecimento automático desligado") : uiText("Reconhecimento automático ligado")}{ruleCount ? formatMessage(' · {count} regra(s)', { count: ruleCount }) : ''}</span>}
      {directive.kind === 'see' && <span>{seeFound === false ? uiText("Referência não encontrada — foi removida?") : uiText("Referência disponível para destaque")}</span>}
    </div>
    <div className="composer-directive-popover-actions flex items-center justify-between gap-2 border-t border-whx-border-soft pt-2">
      <Button icon={directive.kind === 'attach' ? 'folder' : 'edit'} className="!min-h-8 !text-whx-caption" onClick={() => { onEdit(directive); onClose() }}>{directive.kind === 'attach' ? uiText('Configurar conteúdo…') : uiText('Editar')}</Button>
      <Button icon="trash" className="!min-h-8 !border-transparent !bg-transparent !text-whx-caption !text-whx-danger" onClick={() => { onRemove(directive); onClose() }}>{uiText('Remover')}</Button>
    </div>
  </div>
}
