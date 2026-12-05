import { useMemo, type ReactNode } from 'react'
import { EditorAssistantContext } from './editorAssistantContext'
/** Presentation only. Does not create sessions, alter engines or own terminal lifecycles. */
export function EditorAssistantScope({ active, headerOutlet = null, children }: { active: boolean; headerOutlet?: HTMLElement | null; children: ReactNode }) {
  const value = useMemo(() => ({ active, headerOutlet }), [active, headerOutlet])
  return <EditorAssistantContext value={value}>{children}</EditorAssistantContext>
}
