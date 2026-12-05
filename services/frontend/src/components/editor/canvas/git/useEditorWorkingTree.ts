import { useCallback, useEffect, useRef, useState } from 'react'
import { loadEditorGitState, type EditorGitFile } from '../../../../lib/editor/git'
import { useGitLiveRefresh } from '../../../../lib/git/workflow/useGitLiveRefresh'
export function useEditorWorkingTree(session: string, active: boolean) {
  const [gitFiles,setGitFiles] = useState<EditorGitFile[]>([])
  const currentSession = useRef(session)
  currentSession.current = session
  useEffect(() => setGitFiles([]),[session])
  const refreshGitState = useCallback(async () => {
    try { const snapshot = await loadEditorGitState(session); if(currentSession.current === session) setGitFiles(snapshot.files) } catch { if(currentSession.current === session) setGitFiles([]) }
  },[session])
  useEffect(() => {
    void refreshGitState()
    if (!active) return
    const refresh = () => { if (document.visibilityState === 'visible') void refreshGitState() }
    window.addEventListener('wharnex:git-working-tree-changed',refresh)
    return () => window.removeEventListener('wharnex:git-working-tree-changed',refresh)
  },[active,refreshGitState])
  useGitLiveRefresh(active ? session : '',refreshGitState)
  return {gitFiles,refreshGitState}
}
