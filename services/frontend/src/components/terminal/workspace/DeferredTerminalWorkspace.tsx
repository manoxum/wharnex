import { lazy, Suspense, useMemo, useState, type ComponentProps } from 'react'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'
import { loadTerminalWorkspace } from './terminalWorkspaceState'

const LazyTerminalWorkspace = lazy(() => import('./TerminalWorkspace').then(({ TerminalWorkspace }) => ({ default: TerminalWorkspace })))
type Props = ComponentProps<typeof LazyTerminalWorkspace>

export function DeferredTerminalWorkspace(props: Props) {
  const projectPath = props.session.project_path
  const hasRememberedTerminal = useMemo(() => loadTerminalWorkspace(projectPath).tabs.some((tab) => tab.terminalID), [projectPath])
  const requested = props.visible || Boolean(props.runRequest) || hasRememberedTerminal
  const [activated, setActivated] = useState(requested)
  if (requested && !activated) setActivated(true)
  if (!requested && !activated) return null
  return <Suspense fallback={props.visible ? <ContentSkeleton label="A abrir terminal" rows={3}/> : null}>
    <LazyTerminalWorkspace key={projectPath} {...props}/>
  </Suspense>
}
