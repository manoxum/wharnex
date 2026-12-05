import type { ReactNode } from 'react'
/** Shared clipped contour for every editor workspace, including secondary surfaces. */
export function EditorSurface({ children }: { children: ReactNode }) {
  return <div className="editor-main !flex !min-h-0 !min-w-0 !flex-1 !flex-col">
    <div className="editor-area !flex !min-h-0 !min-w-0 !flex-1 !flex-col !overflow-hidden !rounded-xl !border !border-whx-border-soft !bg-whx-surface">{children}</div>
  </div>
}
