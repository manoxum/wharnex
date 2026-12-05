import { useEffect, useRef, useState } from 'react'
import { desktopBridge } from '../../../../../lib/desktop/bridge/desktop'
import { FolderPicker } from './FolderPicker'
export function useFolderPicker() {
  const [request, setRequest] = useState<{ title: string; initialPath: string }>()
  const resolve = useRef<((path: string) => void) | undefined>(undefined)
  useEffect(() => () => resolve.current?.(''), [])
  function finish(path: string) { resolve.current?.(path); resolve.current = undefined; setRequest(undefined) }
  async function choose(title: string, initialPath = '') {
    const native = desktopBridge()?.projects
    if (native) {
      const result = await native.pickDirectory({ title, defaultPath: initialPath || undefined })
      return result.cancelled ? '' : result.path
    }
    resolve.current?.('')
    return new Promise<string>(done => { resolve.current = done; setRequest({ title, initialPath }) })
  }
  return { choose, picker: request ? <FolderPicker {...request} onSelect={finish}/> : null }
}
