import { SignalCore } from '../../../../presentation/chrome/SignalCore'
import { DesktopWindowControls } from '../desktop/DesktopWindowControls'

/** The chooser has no workspace navigation, notification or project controls. */
export function ProjectHomeTitlebar() {
  return <header data-window-titlebar data-project-home-titlebar className="flex h-10 min-h-10 shrink-0 items-center justify-between border-b border-whx-border-soft bg-whx-surface px-3 text-whx-text [-webkit-app-region:drag]">
    <div className="flex items-center gap-2"><SignalCore size="compact" decorative/><strong className="text-whx-label font-semibold">Wharnex</strong><span className="text-whx-caption text-whx-faint">Projects</span></div>
    <div className="[-webkit-app-region:no-drag]"><DesktopWindowControls maximizable={false}/></div>
  </header>
}
