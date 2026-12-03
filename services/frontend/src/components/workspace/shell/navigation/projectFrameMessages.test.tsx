import { render } from '@testing-library/react'
import { useLayoutEffect, useRef } from 'react'
import { expect, it, vi } from 'vitest'
import { announceHeaderPopover } from '../../../../lib/desktop/bridge/headerPopover'
import { useProjectHeaderOverlays } from './projectFrameMessages'

it('closes overlays only in the newly active project before passive effects run', () => {
  const previous = vi.fn()
  const current = vi.fn()
  const frames = new Map<string, HTMLIFrameElement>([
    ['/previous', { contentWindow: { postMessage: previous } } as unknown as HTMLIFrameElement],
    ['/current', { contentWindow: { postMessage: current } } as unknown as HTMLIFrameElement],
  ])
  function Workspace({ project }: { project: string }) {
    const frameRef = useRef(frames)
    const activeProject = useRef(project)
    activeProject.current = project
    useProjectHeaderOverlays(frameRef, activeProject)
    useLayoutEffect(() => {
      if (project === '/current') announceHeaderPopover('appearance')
    }, [project])
    return null
  }

  const view = render(<Workspace project="/previous"/>)
  view.rerender(<Workspace project="/current"/>)

  expect(previous).not.toHaveBeenCalled()
  expect(current).toHaveBeenCalledExactlyOnceWith({ type: 'wharness:close-header-overlays' }, window.location.origin)
})
