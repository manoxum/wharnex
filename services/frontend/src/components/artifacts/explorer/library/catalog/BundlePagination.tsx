import { parsePageSize, type PageSize } from './libraryModel'

export function BundlePagination({ filteredCount, pageSize, page, pageCount, onPageSize, onPage }: { filteredCount: number; pageSize: PageSize; page: number; pageCount: number; onPageSize: (size: PageSize) => void; onPage: (page: number) => void }) {
  const start = filteredCount ? (pageSize === 'all' ? 1 : (page - 1) * pageSize + 1) : 0
  const end = pageSize === 'all' ? filteredCount : Math.min(filteredCount, page * pageSize)
  return <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-whx-border-soft px-4 py-3 text-whx-caption text-whx-faint [&>label]:inline-flex [&>label]:items-center [&>label]:gap-2 [&>div]:flex [&>div]:items-center [&>div]:gap-2 [&_button]:!grid [&_button]:!size-8 [&_button]:!place-items-center [&_button]:!rounded-lg [&_button]:!border-whx-border [&_button]:!bg-whx-control [&_button]:!text-whx-text [&_button:disabled]:!opacity-40 [&_select]:!rounded-lg [&_select]:!border-whx-border [&_select]:!bg-whx-control [&_select]:!text-whx-label [&_select]:!text-whx-text" aria-label="Paginação de bundles">
    <label><span>Por página</span><select value={pageSize} onChange={(event) => onPageSize(parsePageSize(event.target.value))} aria-label="Bundles por página"><option value="20">20</option><option value="50">50</option><option value="100">100</option><option value="all">Todos</option></select></label>
    <span className="font-mono text-whx-caption text-whx-faint">A mostrar {start}–{end} de {filteredCount}</span>
    <div><button type="button" disabled={page <= 1} onClick={() => onPage(Math.max(1, page - 1))} aria-label="Página anterior">‹</button><b>{page} / {pageCount}</b><button type="button" disabled={page >= pageCount} onClick={() => onPage(Math.min(pageCount, page + 1))} aria-label="Página seguinte">›</button></div>
  </div>
}
