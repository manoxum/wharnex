import type { ReactNode, Ref } from 'react'
/** Shared page boundary: a minimal consistent inset reveals every content contour. */
export function CanvasBoundary({ children, ref }: { children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  return <div ref={ref} data-workbench-content className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-1 [&>:is(section,div)]:!m-0 [&>:is(section,div)]:!h-full [&>:is(section,div)]:!min-h-0 [&>:is(section,div)]:!w-full [&>:is(section,div)]:!max-w-none [&>:is(section,div)]:!gap-0 [&>:is(section,div)]:!rounded-xl [&>:is(section,div)]:!border [&>:is(section,div)]:!border-whx-border-soft [&>:is(section,div)]:!p-0">{children}</div>
}
