import { useState, type CSSProperties, type ReactNode } from 'react'
import { useGitFileWidth } from './useGitFileWidth'
import { GitCommitOutlet } from './GitCommitOutlet'
import { EmptyState } from '../../../presentation/workbench'

/** File inventory and review share one canvas; historical tabs retain their complete region. */
export function GitStudioFrame({ reviewing, preview, children }: { reviewing: boolean; preview?: ReactNode; children: ReactNode }) {
  const files = useGitFileWidth()
  const [commitOutlet, setCommitOutlet] = useState<HTMLDivElement | null>(null)
  return <GitCommitOutlet value={reviewing ? commitOutlet : null}><div className="@container/git-studio flex min-h-0 min-w-0 flex-1 flex-col"><div ref={files.root} style={{ '--git-file-width': `${files.width}px` } as CSSProperties} data-git-studio className={`grid min-h-0 min-w-0 flex-1 gap-1 p-0 ${reviewing ? '@min-[880px]/git-studio:grid-cols-[minmax(260px,min(var(--git-file-width),55%))_4px_minmax(0,1fr)] @min-[880px]/git-studio:gap-0 grid-rows-[minmax(180px,45%)_minmax(0,1fr)] @min-[880px]/git-studio:grid-rows-1' : 'grid-cols-1 grid-rows-[minmax(0,1fr)]'}`}>
    <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-whx-border bg-whx-surface">{children}</div>
    {reviewing && <button type="button" role="separator" aria-orientation="vertical" aria-label="Resize Git file list" aria-valuemin={260} aria-valuemax={700} aria-valuenow={files.width} onPointerDown={files.begin} onKeyDown={files.keyboard} className="!hidden @min-[880px]/git-studio:!block !min-h-0 !w-1 !touch-none !cursor-col-resize !rounded-none !border-0 !bg-transparent !p-0 hover:!bg-whx-accent/25 focus-visible:!bg-whx-accent/25"/>}
    {reviewing && <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-whx-border bg-whx-surface"><div className="flex min-h-0 flex-1 flex-col">{preview || <EmptyState icon="git" title="Select a changed file" description="Review its changes here before creating a commit."/>}</div><div ref={setCommitOutlet} data-git-commit-outlet className="shrink-0 [&>div]:rounded-none [&>div]:border-0 [&>div]:border-t [&>div]:p-4"/></div>}
  </div></div></GitCommitOutlet>
}
