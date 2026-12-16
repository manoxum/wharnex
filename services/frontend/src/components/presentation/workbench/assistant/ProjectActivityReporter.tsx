import { useEffect } from 'react'
import { useCliActivity } from '../../../../lib/engine/activity'
import { useCliWork } from '../../../../lib/engine/work'
import type { AssistantActivitySource } from './assistantActivity'

/** Tells the desktop shell whether this embedded project's chat is working, for the project switcher. */
export function ProjectActivityReporter({ projectPath, source }: { projectPath: string; source: AssistantActivitySource }) {
  return source.cli
    ? <CliReporter projectPath={projectPath} scope={source.cli}/>
    : <Report projectPath={projectPath} working={source.working}/>
}

function CliReporter({ projectPath, scope }: { projectPath: string; scope: NonNullable<AssistantActivitySource['cli']> }) {
  const live = useCliActivity(scope.chatId)
  const work = useCliWork(scope)
  const working = !scope.paused && (live === 'working' || (work.state === 'working' && (work.source === 'operator' || live === 'unknown')))
  return <Report projectPath={projectPath} working={working}/>
}

function Report({ projectPath, working }: { projectPath: string; working: boolean }) {
  useEffect(() => {
    window.parent.postMessage({ type: 'wharness:project-activity', projectPath, working }, window.location.origin)
  }, [projectPath, working])
  return null
}
