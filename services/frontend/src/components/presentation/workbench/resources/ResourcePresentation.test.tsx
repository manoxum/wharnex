import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SimplifiedResourceContext } from './resourceContext'
import { ResourceDetails } from './ResourceDetails'
import { ChatArtifactLibrary } from '../../../artifacts/explorer/BundleExplorer'
import { TerminalView } from '../../../execution/history/ExecutionHistorySurface'
import { PlanHistorySurface } from '../../../execution/history/PlanHistorySurface'
import { api } from '../../../../lib/transport/http/api'
import type { Session, HarnessEvent, ChatFileRecord, ExecutionPlan } from '../../../../types'
afterEach(() => vi.restoreAllMocks())
const session = { id:'preview',project_path:'/preview',state:'verified',execution_mode:'protected',automation_mode:'manual',created_at:'2026-12-06T00:00:00Z',context:{id:'ctx',manifest:{id:'ctx',project_root:'/preview',sha256:'preview',files:[],excluded:[],text_truncated:false}} } as Session
it('keeps optional details closed and preserves visible host-impact details', () => {
  const view=render(<SimplifiedResourceContext.Provider value><ResourceDetails title="Optional"><button>Inspect</button></ResourceDetails><ResourceDetails title="Host changes" initiallyOpen><p>Required permission</p></ResourceDetails></SimplifiedResourceContext.Provider>)
  expect(view.container.querySelectorAll('details')[0].open).toBe(false)
  expect(view.container.querySelectorAll('details')[1].open).toBe(true)
})
it('starts Files as a searchable list and retains the card view', async () => {
  vi.spyOn(api,'chatFiles').mockResolvedValue({files:[{name:'notes.md',artifact_id:'file',source:'returned',direction:'output',size:32,created_at:'2026-12-06T00:00:00Z',direct:true} as ChatFileRecord]})
  const view=render(<SimplifiedResourceContext.Provider value><ChatArtifactLibrary sessionId="preview"/></SimplifiedResourceContext.Provider>)
  expect(await screen.findByRole('button',{name:/notes\.md/})).toBeTruthy()
  expect(screen.getByRole('table')).toBeTruthy()
  fireEvent.click(screen.getByTitle('Cards'))
  expect(view.container.querySelector('.chat-file-card')).toBeTruthy()
})
it('keeps recent and failed output open while older successful output is expandable', () => {
  const events=['old','failed','latest'].map((id,index)=>({id,session_id:'preview',type:'command.completed',timestamp:`2026-12-06T00:00:0${index}Z`,data:{run_id:id,argv:['echo',id],exit_code:id==='failed'?1:0,success:id!=='failed',stdout:`${id} output`}})) as HarnessEvent[]
  render(<SimplifiedResourceContext.Provider value><TerminalView session={session} events={events}/></SimplifiedResourceContext.Provider>)
  expect(screen.queryByText('old output')).toBeNull()
  expect(screen.getByText('latest output')).toBeTruthy()
  expect(screen.getByText('failed output')).toBeTruthy()
  fireEvent.click(screen.getByRole('button',{name:'Expand all'}))
  expect(screen.getByText('old output')).toBeTruthy()
  fireEvent.click(screen.getByRole('button',{name:'Collapse all'}))
  expect(screen.queryByRole('log')).toBeNull()
})
it('shows the current plan ahead of its optional history and export', () => {
  const plan={protocol:'harness.execution/v1',plan_id:'p',request_id:'r',status:'ready',summary:'Current plan',risk:'low',requires_approval:false,operations:[],verification:[]} as ExecutionPlan
  const view=render(<SimplifiedResourceContext.Provider value><PlanHistorySurface session={{...session,plan}} events={[]} loading={false} error="" currentPlan={<button>Review current plan</button>} renderHistoricalPlan={()=> <p>Historical version</p>}/></SimplifiedResourceContext.Provider>)
  expect(screen.getByRole('button',{name:'Review current plan'})).toBeTruthy()
  const history=Array.from(view.container.querySelectorAll('details')).find(el=>el.querySelector('summary')?.textContent?.includes('Plan history and export'))
  expect(history?.open).toBe(false)
})
