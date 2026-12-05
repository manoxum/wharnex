import { useId, useState } from 'react'
import { ComposerAttachmentTabs } from './ComposerAttachmentTabs'
import { ReferenceDialog } from '../references/dialogs/ReferenceDialog'
import { AttachmentInventory, AttachmentRules, AttachmentSummary, useAttachmentSelection, type AttachmentSelectionProps } from './selection'
/** Selection is serialized in the prompt marker; the inventory is the backend's effective snapshot. */
export function ComposerAttachmentPanel(props: AttachmentSelectionProps) {
  const selection = useAttachmentSelection(props)
  const rulesId = useId()
  const [rulesOpen, setRulesOpen] = useState(false)
  const { attachments, selected, inspection, error, loading } = selection
  return <ReferenceDialog wide closeLabel="Fechar painel de anexos" title="Message context" label="Conteúdo dos caminhos anexados" subtitle="Sources, files and inclusion rules" icon="folder" onClose={props.onClose} bodyClassName="!flex !flex-col !overflow-hidden !p-0">
    {!attachments.length ? <p className="m-0 p-4 text-whx-label leading-relaxed text-whx-faint">Use <code>@attach</code> or <code>@ref</code> to add a source to this message.</p> : <>
      <div className="shrink-0"><ComposerAttachmentTabs attachments={attachments} selectedKey={selection.selectedKey} onChange={selection.setSelectedKey}/></div>
      <AttachmentSummary selection={selection} rulesId={rulesId} rulesOpen={rulesOpen} onRules={() => setRulesOpen(value => !value)}/>
      {error && <div role="alert" className="shrink-0 border-b border-whx-danger/30 bg-whx-danger/5 px-4 py-2 text-whx-caption text-whx-danger">{error}</div>}
      {inspection?.truncated && <p role="alert" className="!m-0 shrink-0 border-b border-whx-danger/30 bg-whx-danger/5 px-4 py-2 text-whx-caption text-whx-danger">Attachment limit reached. This source is incomplete; review the selection before sending.</p>}
      {selected && <div className="flex min-h-0 flex-1 overflow-hidden">
        {rulesOpen && inspection?.kind === 'directory' && <div id={rulesId} className="flex min-h-0 w-full shrink-0 min-[760px]:w-auto"><AttachmentRules selection={selection}/></div>}
        <div className={`min-h-0 min-w-0 flex-1 ${rulesOpen && inspection?.kind === 'directory' ? 'hidden min-[760px]:flex' : 'flex'}`}><AttachmentInventory key={selection.selectedKey} entries={inspection?.entries || []} loading={loading} onSelect={selection.selectEntry}/></div>
      </div>}
    </>}
  </ReferenceDialog>
}
