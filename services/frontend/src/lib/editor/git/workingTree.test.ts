import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../transport/http/api'
import type { GitOverview } from '../../../types'
import { loadEditorGitDiff, loadEditorGitState } from './workingTree'
afterEach(() => vi.restoreAllMocks())
describe('Editor Git repository ownership', () => {
  it('finds exact modified files in nested repositories and sends their diffs to the owning repository', async () => {
    const root = {available:true,working:{files:[{path:'vendor/ui',kind:'submodule',status:'modified'}]},repositories:[{path:'',root:true,initialized:true,available:true},{path:'vendor/ui',root:false,initialized:true,available:true},{path:'vendor/ui/nested',root:false,initialized:true,available:true}]} as GitOverview
    vi.spyOn(api,'gitOverview').mockImplementation(async (_id,repository) => repository === 'vendor/ui' ? {available:true,working:{files:[{path:'src/App.tsx',kind:'change',status:'modified',additions:3},{path:'deleted.ts',kind:'change',status:'deleted'}]}} as GitOverview : repository === 'vendor/ui/nested' ? {available:true,working:{files:[{path:'index.ts',kind:'change',status:'added'}]}} as GitOverview : root)
    const snapshot = await loadEditorGitState('session')
    expect(snapshot.files.map(file => file.path)).toEqual(['vendor/ui','vendor/ui/deleted.ts','vendor/ui/nested/index.ts','vendor/ui/src/App.tsx'])
    const selected = snapshot.files.find(file => file.path.endsWith('App.tsx'))!
    vi.spyOn(api,'gitFileDiff').mockResolvedValue({path:'src/App.tsx',diff:'@@ -1 +1 @@\n-old\n+new'} as never)
    expect((await loadEditorGitDiff('session',selected)).path).toBe('vendor/ui/src/App.tsx')
    expect(api.gitFileDiff).toHaveBeenCalledWith('session','src/App.tsx','vendor/ui')
  })
  it('reports unavailable nested repositories without dropping the root changes', async () => {
    vi.spyOn(api,'gitOverview').mockImplementation(async (_id,repository) => {
      if(repository) throw new Error('offline')
      return {available:true,working:{files:[{path:'root.ts',kind:'change',status:'modified'}]},repositories:[{path:'child',initialized:true,available:true,root:false}]} as GitOverview
    })
    const snapshot = await loadEditorGitState('session')
    expect(snapshot.files[0].path).toBe('root.ts');expect(snapshot.unavailable).toEqual(['child'])
  })
})
