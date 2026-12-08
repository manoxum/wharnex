import { useCallback, useRef, useState, type KeyboardEvent } from 'react'
import type { DockerOverview } from '../../../../../types'
import { dockerSelectionExists, firstDockerSelection, type DockerSelection } from '../../resources'

export function useDockerDetailSelection() {
  const [selection, setSelection] = useState<DockerSelection | null>(null)
  const dismissed = useRef(false)
  const origin = useRef<HTMLElement | null>(null)
  const root = useRef<HTMLElement>(null)
  const reconcile = useCallback((overview: DockerOverview) => {
    setSelection(current => current && dockerSelectionExists(overview, current) ? current : dismissed.current ? null : firstDockerSelection(overview))
  }, [])
  function select(next: DockerSelection) {
    const focused = document.activeElement
    origin.current = focused instanceof HTMLElement && root.current?.contains(focused) ? focused : null
    if (selection?.kind === next.kind && selection.key === next.key) { close(); return }
    dismissed.current = false
    setSelection(next)
  }
  function close() {
    dismissed.current = true
    setSelection(null)
    const target = origin.current?.isConnected ? origin.current : root.current?.querySelector<HTMLInputElement>('input[type=search]')
    target?.focus({ preventScroll: true })
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || !selection) return
    if (event.target instanceof Element && event.target.closest('[role=dialog], [role=alertdialog], [role=menu], [role=listbox]')) return
    event.preventDefault()
    event.stopPropagation()
    close()
  }
  return { selection, root, reconcile, select, close, onKeyDown }
}
