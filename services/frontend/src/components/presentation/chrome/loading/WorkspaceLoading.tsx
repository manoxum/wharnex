import { Icon } from '../Icon'
const line = 'block h-2.5 rounded-full bg-whx-border-soft motion-safe:animate-pulse'
/** Holds only the missing canvas; already loaded navigation and data stay in place. */
export function WorkspaceSkeleton() {
  return <div role="status" aria-busy="true" aria-label="A restaurar o workspace" className="flex h-full min-h-0 min-w-0 gap-1 overflow-hidden bg-whx-bg p-1">
    <aside className="hidden w-[224px] shrink-0 rounded-xl border border-whx-border-soft bg-whx-side p-3 min-[901px]:block"><span className={`${line} mb-5 w-24`}/>{[1,2,3,4,5].map(item => <div key={item} className="mb-2 flex h-9 items-center gap-3 rounded-lg px-2"><i className="size-4 rounded bg-whx-border-soft"/><i className={`${line} w-24`}/></div>)}</aside>
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-whx-border-soft bg-whx-surface"><header className="flex h-10 shrink-0 items-center gap-2 border-b border-whx-border-soft px-3"><Icon name="workspace" size={15}/><span className="text-whx-label text-whx-soft">Opening workspace…</span></header><div className="grid content-start gap-4 p-4">{[42,68,53,76,31].map((width,index) => <i key={index} className={line} style={{width:`${width}%`}}/>)}</div><span className="mt-auto px-4 pb-4 text-whx-caption text-whx-faint">Restoring your project and conversations</span></section>
  </div>
}
export function ProjectHomeSkeleton() {
  return <section role="status" aria-busy="true" aria-label="A carregar projetos" className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
    <div className="flex h-10 shrink-0 items-center gap-2"><Icon name="folder" size={16}/><span className="text-whx-label text-whx-soft">Loading projects…</span></div>
    <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-whx-border-soft bg-whx-surface p-3"><div className="mb-4 flex h-9 items-center rounded-lg border border-whx-border-soft bg-whx-control px-3"><i className={`${line} w-40`}/></div>{[1,2,3,4].map(item => <div key={item} className="mb-1.5 flex h-14 items-center gap-3 rounded-xl border border-whx-border-soft px-3"><i className="size-8 shrink-0 rounded-lg bg-whx-muted"/><div className="grid flex-1 gap-2"><i className={`${line} w-36`}/><i className={`${line} w-52 max-w-full`}/></div></div>)}</div>
  </section>
}
