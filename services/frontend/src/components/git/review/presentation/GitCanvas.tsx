import { translate as uiText } from "../../../../lib/workspace/localization"
import type { ReactNode } from 'react'
/** Full-width canvas shared by every Git destination; controls own their internal spacing. */
export function GitCanvas({ view, children }: { view: string; children: ReactNode }) {
  return <section className="git-drawer @container !flex !h-full !min-h-0 !min-w-0 !w-full !flex-col !gap-0 !overflow-hidden !bg-whx-bg !p-0" data-git-view={view} aria-label={uiText("Git do projeto")}>{children}</section>
}
