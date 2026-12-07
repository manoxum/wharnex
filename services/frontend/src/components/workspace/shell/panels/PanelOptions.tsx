import type { ReactNode } from 'react'
import type { WorkspaceRailSide } from '../../../../lib/workspace/layout/workspaceRailLayout'
import { formatMessage, translate as uiText } from '../../../../lib/workspace/localization'
import { Button, ControlPopover } from '../../../presentation/workbench'

export function PanelOptions({ label, scale, onScale, onReload, maximized, onMaximize, side, pinned, onMove, onClose, children }: { children?: ReactNode; label: string; scale: number; onScale: (delta: number) => void; onReload?: () => void; maximized?: boolean; onMaximize?: () => void; side?: WorkspaceRailSide; pinned?: boolean; onMove?: (side: WorkspaceRailSide, pinned: boolean) => void; onClose?: () => void }) {
  return <ControlPopover label={formatMessage('Opções do painel {path}', { path: uiText(label) })} density="compact" icon="more-horizontal">{(close) => <>
    {onMaximize && <Button icon="monitor" onClick={() => { onMaximize(); close() }}>{uiText(maximized ? 'Restaurar painel' : 'Maximizar painel')}</Button>}
    {onMove && side && <><Button icon="arrow-right" onClick={() => { onMove(side === 'left' ? 'right' : 'left', Boolean(pinned)); close() }}>{uiText(side === 'left' ? 'Mover para a direita' : 'Mover para a esquerda')}</Button><Button icon="pin" onClick={() => { onMove(side, !pinned); close() }}>{uiText(pinned ? 'Desafixar da barra' : 'Fixar na barra')}</Button></>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-whx-label text-whx-soft">{uiText('Tamanho do texto')} <b className="ml-1 font-mono">{Math.round(scale * 100)}%</b></span>
      <div className="flex gap-1">
        <Button aria-label={`Diminuir texto do painel ${label}`} disabled={scale <= 0.8} onClick={() => onScale(-0.1)}>A−</Button>
        <Button aria-label={`Aumentar texto do painel ${label}`} disabled={scale >= 1.4} onClick={() => onScale(0.1)}>A+</Button>
      </div>
    </div>
    {children}
    {onReload && <Button icon="refresh" onClick={onReload}>{uiText('Recarregar painel')}</Button>}
    {onClose && <Button icon="close" tone="quiet" onClick={() => { close(); onClose() }}>{uiText('Fechar painel')}</Button>}
    <p className="!m-0 !text-whx-caption !leading-relaxed !text-whx-faint">{uiText('Arraste a divisória para redimensionar. O tamanho e a disposição são conservados ao recolher.')}</p>
  </>}</ControlPopover>
}
