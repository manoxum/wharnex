import type { ReactNode, RefObject } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'

type Filter = { label: string; mark: string; active: boolean; toggle: () => void }

export const searchActionClass = 'relative !grid !size-6 !min-h-0 shrink-0 place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-faint !shadow-none enabled:hover:!bg-whx-hover enabled:hover:!text-whx-text focus-visible:!outline-1 focus-visible:!outline-whx-focus disabled:!cursor-default disabled:!opacity-40'
const fieldClass = '!min-h-0 !min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !px-0 !py-0 !font-sans !text-[12px] !leading-[18px] !text-whx-text !shadow-none !outline-none'
export const searchInputRowClass = 'flex min-h-7 min-w-0 items-center gap-1.5 rounded-md border border-whx-border-soft bg-whx-control px-1.5 text-whx-faint focus-within:border-whx-focus'

export function SearchControls({ project, query, onQuery, pending, busy, inputRef, filters, replaceOpen, toggleReplace, children }: {
  project: boolean
  query: string
  onQuery: (value: string) => void
  pending: boolean
  busy: boolean
  inputRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>
  filters: Filter[]
  replaceOpen: boolean
  toggleReplace?: () => void
  children?: ReactNode
}) {
  return <div className={`grid shrink-0 gap-x-1.5 gap-y-1 px-2 py-2 ${toggleReplace ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-1'}`}>
    {toggleReplace && <button type="button" className={`${searchActionClass} self-start mt-0.5`} aria-label="Substituir…" aria-expanded={replaceOpen}
      title={replaceOpen ? 'Recolher substituição' : 'Mostrar substituição'} disabled={busy} onClick={toggleReplace}>
      <span className={replaceOpen ? 'rotate-90' : undefined}><Icon name="chevron-right" size={14}/></span>
    </button>}
    <div className={searchInputRowClass}>
      <Icon name="search" size={13}/>
      {project ? <textarea data-editor-autofocus className={`${fieldClass} !resize-none !py-0.5`} ref={(node) => { inputRef.current = node }}
        rows={Math.min(3, query.split('\n').length)} disabled={busy} value={query} onChange={(event) => onQuery(event.target.value)}
        placeholder="Pesquisar no projeto…" aria-label="Texto a pesquisar"/>
        : <input data-editor-autofocus className={`${fieldClass} !h-6`} ref={(node) => { inputRef.current = node }} value={query}
          onChange={(event) => onQuery(event.target.value)} placeholder="Nome ou caminho…" aria-label="Nome do ficheiro"/>}
      {pending ? <span className="mx-1 size-3 shrink-0 animate-spin rounded-full border border-whx-border border-t-whx-primary" aria-label="A pesquisar"/>
        : query && <button type="button" className={searchActionClass} onClick={() => onQuery('')} disabled={busy}
          aria-label="Limpar pesquisa" title="Limpar pesquisa"><Icon name="close" size={12}/></button>}
      {project && <div className="flex shrink-0 items-center gap-0.5 border-l border-whx-border-soft pl-1" role="group" aria-label="Opções de pesquisa">
        {filters.map(({ label, mark, active, toggle }) => <button type="button" key={label} className={`${searchActionClass} !font-mono !text-[11px] !font-semibold aria-pressed:!bg-whx-selection aria-pressed:!text-whx-text max-[420px]:!w-5`}
          aria-label={label} aria-pressed={active} disabled={busy} title={label} onClick={toggle}>{mark}</button>)}
      </div>}
    </div>
    {children && <div className={toggleReplace ? 'col-start-2 min-w-0' : 'min-w-0'}>{children}</div>}
  </div>
}
