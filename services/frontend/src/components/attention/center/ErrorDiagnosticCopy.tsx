import { useState } from 'react'
import { copyEditorText } from '../../../lib/editor/files'
import { translate as uiText } from '../../../lib/workspace/localization'
import { IconButton } from '../../presentation/workbench'

export function ErrorDiagnosticCopy({ diagnostic, copied, onFeedback }: {
  diagnostic: string
  copied: boolean
  onFeedback: (status: 'copied' | 'failed') => void
}) {
  const [copying, setCopying] = useState(false)

  async function copy() {
    setCopying(true)
    try {
      await copyEditorText(diagnostic)
      onFeedback('copied')
    } catch {
      onFeedback('failed')
    } finally {
      setCopying(false)
    }
  }

  return <IconButton icon={copied ? 'check' : 'copy'} label={uiText('Copiar erro')} className="!size-6 !min-h-6 !rounded-md [&>svg]:size-3.5" disabled={copying} onClick={() => void copy()}/>
}
