import { translate as uiText } from '../../../../lib/workspace/localization'
import type { ReactNode } from 'react'
import { Button, StatusBadge } from '../../../presentation/workbench'
import { SettingsPage } from '../presentation'

export function ConnectionSettingsFrame({ title, description, notice, catalogOpen, onCatalog, catalogLabel = 'Adicionar provider', children }: {
  title: string; description: string; notice: ReactNode; catalogLabel?: string; catalogOpen: boolean; onCatalog: () => void; children: ReactNode
}) {
  return <SettingsPage title={title} description={description} actions={<Button icon={catalogOpen ? 'close' : 'plus'} aria-expanded={catalogOpen} onClick={onCatalog}>{catalogOpen ? uiText("Fechar catálogo") : uiText(catalogLabel)}</Button>}>
    <details className="text-whx-caption text-whx-faint"><summary className="w-fit cursor-pointer focus-visible:outline-whx-focus">{uiText("Sobre esta integração")}</summary><div className="max-w-[68ch] pt-2 leading-relaxed">{typeof notice === 'string' ? uiText(notice) : notice}</div></details>
    {children}
  </SettingsPage>
}
export function ConnectionSaveBar({ count, noun, busy, onSave }: { count: number; noun: string; busy: boolean; onSave: () => void }) {
  return <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-whx-border-soft bg-whx-bg py-2 text-whx-caption text-whx-faint"><span>{count} {uiText(noun)}</span><Button tone="primary" icon="save" disabled={busy} onClick={onSave}>{busy ? uiText("A guardar…") : uiText("Guardar configuração")}</Button></div>
}
export function ConnectionStatus({ warning, children }: { warning: boolean; children: ReactNode }) {
  return <div role="status" className="grid gap-2 text-whx-label text-whx-soft"><StatusBadge tone={warning ? 'warning' : 'success'} icon={warning ? 'info' : 'check'}>{uiText("Configuração guardada")}</StatusBadge><p className="!m-0 !text-whx-caption !leading-relaxed !text-whx-faint">{children}</p></div>
}
