import type { ReactNode } from 'react'
import { StudioBrand } from '../StudioBrand'
import { useNavigationWidth } from '../../navigation/useNavigationWidth'

/** Desktop and browser share geometry; only native window controls add a column. */
export function WorkbenchHeader({ desktop = false, identity, branch, actions, controls }: { desktop?: boolean; identity: ReactNode; branch?: ReactNode; actions: ReactNode; controls?: ReactNode }) {
  const { collapsed } = useNavigationWidth()
  const columns = collapsed ? (desktop ? '!grid-cols-[48px_auto_minmax(0,1fr)_auto_auto]' : '!grid-cols-[48px_auto_minmax(0,1fr)_auto]') : (desktop ? '!grid-cols-[224px_auto_minmax(0,1fr)_auto_auto]' : '!grid-cols-[224px_auto_minmax(0,1fr)_auto]')
  return <header data-window-titlebar={desktop || undefined} data-navigation-collapsed={collapsed} className={`workspace-topbar ${desktop ? 'multi-project-bar [-webkit-app-region:drag] !shadow-none' : ''} !box-border !relative !grid !h-16 !min-h-16 !basis-auto !shrink-0 !min-w-0 !items-center !gap-3 !border-b !border-whx-border !bg-whx-surface !p-0 !text-whx-text ${columns} max-[900px]:!h-auto max-[900px]:!min-h-[58px] ${desktop ? 'max-[900px]:!grid-cols-[minmax(0,1fr)_auto_auto]' : 'max-[900px]:!grid-cols-[minmax(0,1fr)_auto]'} max-[900px]:!gap-x-2 max-[900px]:!gap-y-1 max-[900px]:!px-2 max-[900px]:!py-1`}>
    <div className="h-full max-[900px]:hidden"><StudioBrand collapsed={collapsed}/></div>
    <div className="flex min-w-0 max-w-[300px] items-center gap-2.5 [-webkit-app-region:no-drag] min-[901px]:pl-3 max-[900px]:!col-start-1 max-[900px]:!row-start-1">{identity}</div>
    <div className={`workspace-switches !min-w-0 [-webkit-app-region:no-drag] min-[901px]:!justify-start ${desktop ? 'max-[900px]:!col-span-3' : 'max-[900px]:!col-span-2'} max-[900px]:!col-start-1 max-[900px]:!row-start-2 [&_.project-git-badge]:!max-w-[360px] [&_.project-git-version]:max-[1100px]:!hidden`}>{branch}</div>
    <div className="flex min-w-0 items-center justify-end [-webkit-app-region:no-drag] max-[900px]:!col-start-2 max-[900px]:!row-start-1">{actions}</div>
    {controls && <div className="flex h-full shrink-0 items-center pr-2 [-webkit-app-region:no-drag] max-[900px]:!col-start-3 max-[900px]:!row-start-1">{controls}</div>}
  </header>
}
