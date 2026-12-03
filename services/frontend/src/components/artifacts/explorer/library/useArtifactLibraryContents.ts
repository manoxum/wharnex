import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../../../lib/transport/http/api'
import { errorMessage } from '../../../../lib/workspace/dialogs/errorMessage'
import type { BackendStorageUsage, ManagedArtifact } from '../../../../types'
import { artifactKey } from './artifactPresentation'

export type LibraryMode = 'library' | 'bundles'
const empty: ManagedArtifact[] = []

export function useArtifactLibraryContents(mode: LibraryMode, onError: (message: string) => void) {
  const [catalog, setCatalog] = useState({ mode, items: empty })
  const [storage, setStorage] = useState<BackendStorageUsage>()
  const [selectedKeys, setSelectedKeys] = useState(() => new Set<string>())
  const [loading, setLoading] = useState(true)
  const active = useRef({ mode, onError })
  active.current = { mode, onError }
  const mounted = useRef(false)
  const sequence = useRef(0)

  const refresh = useCallback(async () => {
    if (!mounted.current) return
    const requestedMode = active.current.mode
    const request = ++sequence.current
    const ownsRequest = () => request === sequence.current && requestedMode === active.current.mode
    setLoading(true)
    setCatalog((current) => current.mode === requestedMode ? current : { mode: requestedMode, items: empty })
    void api.storage().then(
      (value) => { if (ownsRequest()) setStorage(value) },
      () => { if (ownsRequest()) setStorage(undefined) },
    )
    try {
      const response = requestedMode === 'library' ? await api.managedArtifacts('', false, 'library') : await api.managedArtifacts('', true)
      if (!ownsRequest()) return
      const items = response.artifacts || empty
      setCatalog({ mode: requestedMode, items })
      setSelectedKeys((current) => {
        if (!current.size) return current
        const live = new Set(items.map(artifactKey))
        const retained = [...current].filter((key) => live.has(key))
        return retained.length === current.size ? current : new Set(retained)
      })
    } catch (error) {
      if (ownsRequest()) active.current.onError(errorMessage(error))
    } finally {
      if (ownsRequest()) setLoading(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    setSelectedKeys((current) => current.size ? new Set() : current)
    void refresh()
    return () => { mounted.current = false; sequence.current++ }
  }, [mode, refresh])

  return { items: catalog.mode === mode ? catalog.items : empty, storage, selectedKeys, setSelectedKeys, loading, refresh }
}
