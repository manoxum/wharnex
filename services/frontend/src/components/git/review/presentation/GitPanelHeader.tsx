import type { ReactNode } from 'react'
import { IconButton, PanelHeader } from '../../../presentation/workbench'
import { translate as uiText } from '../../../../lib/workspace/localization'
export function GitPanelHeader({ branch, disabled, onRefresh, onClose, publication }: { publication?: ReactNode; branch?: string; disabled: boolean; onRefresh: () => void; onClose: () => void }) {
  return <PanelHeader translateDescription={false} title={uiText("Git")} description={branch} icon="git" actions={<>{publication}<IconButton label={uiText('Atualizar estado do Git')} icon="refresh" disabled={disabled} onClick={onRefresh}/><IconButton label={uiText('Fechar Git')} icon="close" onClick={onClose}/></>}/>
}
