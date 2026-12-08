import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
import { StatusBadge } from '../../../presentation/workbench'

export function AppearancePreview() {
  return <aside aria-label={uiText('Pré-visualização da aparência')} className="min-w-0 self-start rounded-xl border border-whx-border bg-whx-side">
    <header className="border-b border-whx-border-soft px-4 py-3">
      <h4 className="!m-0 !text-whx-label !font-semibold !text-whx-text">{uiText('Pré-visualização')}</h4>
      <p className="!mb-0 !mt-1 !text-whx-caption !text-whx-faint">{uiText('Tema e tipografia atuais.')}</p>
    </header>
    <div className="grid gap-3 p-3">
      <div aria-hidden="true" className="grid gap-2 rounded-lg border border-whx-accent bg-whx-accent-soft p-3">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <strong className="inline-flex items-center gap-2 text-whx-label text-whx-text"><Icon name="list" size={14}/>{uiText('Tarefa de exemplo')}</strong>
          <StatusBadge icon="clock" tone="info">{uiText('Em curso')}</StatusBadge>
        </div>
        <span className="text-whx-caption text-whx-soft">{uiText('Texto secundário e estados do projeto')}</span>
      </div>
      <pre aria-hidden="true" className="!m-0 overflow-x-auto rounded-lg border border-whx-border-soft bg-whx-bg p-3 font-mono text-whx-label text-whx-soft"><code>const project = 'Wharnex'</code></pre>
      <div aria-hidden="true" className="flex items-center justify-between gap-2 rounded-lg border border-whx-border-soft bg-whx-control p-2 text-whx-caption text-whx-faint">
        <span>{uiText('Digite uma mensagem…')}</span>
        <span className="grid size-8 place-items-center rounded-md bg-whx-primary text-whx-on-primary"><Icon name="send" size={14}/></span>
      </div>
    </div>
  </aside>
}
