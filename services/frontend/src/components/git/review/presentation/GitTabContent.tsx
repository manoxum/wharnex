import type { ReactNode } from 'react'

export function GitTabContent({ label, stretch, children }: {
  label: string
  stretch: boolean
  children: ReactNode
}) {
  const layout = stretch
    ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden'
    : 'grid min-h-0 min-w-0 flex-1 content-start overflow-y-auto'

  return <div className={`git-tab-content ${layout} w-full !m-0 !gap-0 !p-0`} role="tabpanel" aria-label={label}>
    {children}
  </div>
}
