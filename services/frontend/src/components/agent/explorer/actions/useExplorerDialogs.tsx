import { useEffect, useRef, useState } from 'react'
import { NameDialog, type NameRequest } from './NameDialog'

export function useExplorerDialogs(project: string) {
  const [request, setRequest] = useState<NameRequest>()
  const resolve = useRef<((value?: string) => void) | undefined>(undefined)
  useEffect(() => () => resolve.current?.(), [])
  function finish(value?: string) { resolve.current?.(value); resolve.current = undefined; setRequest(undefined) }
  function ask(request: NameRequest) { resolve.current?.(); return new Promise<string | undefined>(done => { resolve.current = done; setRequest(request) }) }
  return { ask, dialog: request ? <NameDialog project={project} request={request} onFinish={finish}/> : null }
}
