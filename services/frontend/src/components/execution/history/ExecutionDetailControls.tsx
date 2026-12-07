import { Button } from '../../presentation/workbench'
export function ExecutionDetailControls({ count, expand, collapse }: { count: number; expand: () => void; collapse: () => void }) {
  return <div className="flex flex-wrap items-center gap-2 border-b border-whx-border-soft px-1 pb-2 text-whx-caption text-whx-faint">
    <span className="min-w-0 flex-1">{count} events · expand for logs and command details</span>
    <Button className="!min-h-7 !px-2 !py-1 !text-whx-caption" onClick={expand}>Expand all</Button>
    <Button className="!min-h-7 !px-2 !py-1 !text-whx-caption" onClick={collapse}>Collapse all</Button>
  </div>
}
