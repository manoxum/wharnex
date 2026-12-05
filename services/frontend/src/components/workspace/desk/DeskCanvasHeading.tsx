import type { WorkspaceMode } from '../../../types'
import { translate as uiText } from '../../../lib/workspace/localization'

export function DeskCanvasHeading({ mode }: { mode: WorkspaceMode }) {
  return <h1 data-desk-heading className="sr-only">{uiText(mode === 'editor' ? 'Editor' : 'Chat assistente')}</h1>
}
