import { memo, useCallback, useState, type RefObject } from 'react'
import { projectDisplayName } from '../../../../lib/project/context'
import { WorkspaceSkeleton } from '../../../presentation/chrome/Skeleton'
import { publishActivation } from './frameActivation'

type FrameRegistry = RefObject<Map<string, HTMLIFrameElement>>

export const ProjectFrameStage = memo(function ProjectFrameStage({ activeProject, projects, started, ready, frames }: {
  activeProject: string; projects: string[]; started: ReadonlySet<string>; ready: string[]; frames: FrameRegistry
}) {
  return <section className="bound-project-stage">
    {projects.filter(project => started.has(project)).map(project => <ProjectFrame key={project} project={project} projects={projects} frames={frames} active={project === activeProject} ready={ready.includes(project)}/>)}
    {activeProject && !ready.includes(activeProject) && <div className="bound-project-loading"><WorkspaceSkeleton/></div>}
  </section>
})

const ProjectFrame = memo(function ProjectFrame({ project, projects, frames, active, ready }: {
  project: string; projects: string[]; frames: FrameRegistry; active: boolean; ready: boolean
}) {
  const register = useCallback((node: HTMLIFrameElement | null) => {
    if (node) frames.current.set(project, node)
    else frames.current.delete(project)
  }, [frames, project])

  const [src] = useState(() => projectFrameURL(project))
  return <iframe ref={register}
    className={`bound-project-frame ${active ? 'active' : ''} ${ready ? '' : 'booting'}`}
    title={`Wharnex · ${projectDisplayName(project)}`}
    src={src}
    onLoad={event => publishActivation(event.currentTarget, active, projects)}
  />
})

function projectFrameURL(projectPath: string) {
  const url = new URL(window.location.href)
  url.searchParams.set('embedded', '1')
  url.searchParams.set('project', projectPath)
  url.searchParams.delete('active')
  return url.toString()
}
