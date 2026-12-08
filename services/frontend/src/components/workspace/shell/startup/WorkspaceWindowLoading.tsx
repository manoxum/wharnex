import { SignalCore } from '../../../presentation/chrome/SignalCore'
import { WorkspaceSkeleton } from '../../../presentation/chrome/Skeleton'
import { DesktopWindowControls } from '../chrome'

export function WorkspaceWindowLoading() {
  return <main className="flex h-full min-h-0 flex-col bg-whx-bg text-whx-text">
    <header data-window-titlebar className="flex h-10 shrink-0 items-center justify-between border-b border-whx-border-soft bg-whx-surface px-3 [-webkit-app-region:drag]">
      <div className="flex items-center gap-2"><SignalCore size="compact" decorative/><strong className="text-whx-label font-semibold">Wharnex</strong></div>
      <div className="[-webkit-app-region:no-drag]"><DesktopWindowControls/></div>
    </header>
    <div className="min-h-0 flex-1"><WorkspaceSkeleton/></div>
  </main>
}
