import { useContext } from 'react'
import { SimplifiedResourceContext } from '../../../presentation/workbench/resources/resourceContext'
import { Icon } from '../../../presentation/chrome/Icon'
export function ChatFilesHeader({ files, bundles }: { files: number; bundles: number }) {
  const simplified = useContext(SimplifiedResourceContext)
  if (simplified) return <header className="flex flex-wrap items-center gap-2 border-b border-whx-border-soft px-3 py-2 text-whx-caption text-whx-faint">
    <Icon name="folder" size={14}/><span><b className="font-medium text-whx-text">{files}</b> files</span><span aria-hidden="true">·</span><span>{bundles} bundles</span>
    <span className="ml-auto">Select a file to preview</span>
  </header>
  return <header className="chat-artifact-library-header"><div><span><Icon name="folder" size={14}/></span><div><strong>Ficheiros do chat</strong><small>Anexos enviados e ficheiros devolvidos pelo GPT numa única área. Os bundles do protocolo continuam disponíveis separadamente.</small></div></div><div className="chat-artifact-library-counts"><b>{files}</b><span>ficheiros</span><b>{bundles}</b><span>bundles</span></div></header>
}
