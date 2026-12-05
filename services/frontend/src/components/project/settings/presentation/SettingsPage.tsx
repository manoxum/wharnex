import type { ReactNode } from 'react'

export function SettingsPage({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="mx-auto grid min-w-0 max-w-[1200px] gap-5 px-6 py-4 max-[760px]:gap-4 max-[760px]:p-4">
    <header className="grid min-w-0 gap-2">
      <h3 title={description} aria-description={description} className="sr-only">{title}</h3>
      {description && <p className="!m-0 max-w-[65ch] !text-whx-caption !leading-relaxed !text-whx-faint">{description}</p>}
    </header>{children}
  </section>
}
export function SettingsGroup({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="grid min-w-0 gap-3 border-t border-whx-border-soft pt-6"><div><h4 className="!m-0 !text-whx-label !font-semibold !text-whx-text">{title}</h4>{description && <p className="!mb-0 !mt-1 !text-whx-caption !leading-relaxed !text-whx-faint">{description}</p>}</div>{children}</section>
}
