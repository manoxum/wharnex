import { clip } from './transcript.mjs'
const statuses = new Set(['pending', 'in_progress', 'completed', 'cancelled'])
const safeStatus = (value) => statuses.has(value) ? value : value === 'deleted' ? 'cancelled' : 'pending'
const visibleText = (message) => typeof message?.content === 'string' ? message.content : (message?.content || []).filter((block) => ['text', 'output_text'].includes(block.type)).map((block) => block.text || '').join('\n')
function object(value) { try { const parsed = typeof value === 'string' ? JSON.parse(value) : value; return parsed && typeof parsed === 'object' ? parsed : {} } catch { return {} } }

/** Lifecycle and task status come from typed native records, never from judging assistant prose. */
export function sessionWork(rows, engine) {
  let state = 'unknown', at = '', cycleAt = '', summary = '', tasksAt = '', summaryTruncated = false, completed = false
  let tasks = [], finalText = ''
  const creates = new Map()
  const begin = (timestamp) => {
    if (state === 'idle' && completed) { tasks = []; tasksAt = ''; summary = ''; finalText = ''; creates.clear(); cycleAt = timestamp }
    if (!cycleAt) cycleAt = timestamp
    state = 'working'; at = timestamp; completed = false
  }
  const finish = (text, timestamp) => {
    state = 'idle'; at = timestamp; completed = true
    const result = text || finalText
    summary = clip(result, 12000); summaryTruncated = result.length > 12000
  }
  const setList = (list, timestamp, source) => {
    if (!Array.isArray(list)) return
    tasks = list.slice(0, 100).flatMap((item, index) => {
      const title = clip(item.step || item.content || item.subject, 500)
      return title ? [{ id: clip(String(item.id || `step-${index + 1}`), 100), title, status: safeStatus(item.status), source }] : []
    })
    tasksAt = timestamp
  }
  const tool = (name, raw, callId, timestamp) => {
    const input = object(raw)
    if (name === 'update_plan') setList(input.plan, timestamp, 'update_plan')
    if (name === 'TodoWrite') setList(input.todos, timestamp, 'TodoWrite')
    if (name === 'TaskCreate' && input.subject && tasks.length < 100) {
      const task = { id: `call-${callId}`, title: clip(input.subject, 500), status: 'pending', source: 'TaskCreate' }
      tasks.push(task); creates.set(callId, task); tasksAt = timestamp
    }
    if (name === 'TaskUpdate' && typeof input.taskId === 'string') {
      let task = tasks.find((item) => item.id === input.taskId)
      if (!task && tasks.length < 100) { task = { id: clip(input.taskId, 100), title: clip(input.subject || `Tarefa ${input.taskId}`, 500), status: 'pending', source: 'TaskUpdate' }; tasks.push(task) }
      if (task) { if (input.status) task.status = safeStatus(input.status); if (input.subject) task.title = clip(input.subject, 500); tasksAt = timestamp }
    }
  }
  for (const row of rows) {
    const timestamp = typeof row.timestamp === 'string' ? row.timestamp : ''
    if (engine === 'codex') {
      const p = row.payload || {}
      if (row.type === 'event_msg') {
        if (['task_started', 'turn_started'].includes(p.type)) begin(timestamp)
        if (['task_complete', 'turn_complete'].includes(p.type)) finish(typeof p.last_agent_message === 'string' ? p.last_agent_message : '', timestamp)
        if (p.type === 'turn_aborted') { state = 'idle'; at = timestamp; completed = false }
        if (p.type === 'plan_update') setList(p.plan, timestamp, 'update_plan')
      }
      if (row.type === 'response_item' && p.type === 'message' && p.role === 'assistant' && p.phase !== 'analysis') finalText = visibleText(p)
      if (row.type === 'response_item' && p.type === 'function_call') tool(p.name, p.arguments, p.call_id, timestamp)
    } else {
      if (row.isMeta) continue
      const message = row.message || {}, blocks = Array.isArray(message.content) ? message.content : []
      if (row.type === 'user' && (typeof message.content === 'string' || blocks.some((block) => block.type === 'text')) && !blocks.some((block) => block.type === 'tool_result')) begin(timestamp)
      if (row.type === 'assistant') {
        const text = visibleText(message)
        if (text) finalText = text
        for (const block of blocks) if (block.type === 'tool_use') tool(block.name, block.input, block.id, timestamp)
        if (message.stop_reason === 'end_turn') finish(text, timestamp)
      }
      if (row.type === 'system' && row.subtype === 'turn_duration') finish('', timestamp)
      for (const block of blocks) if (block.type === 'tool_result' && creates.has(block.tool_use_id)) {
        const result = object(row.toolUseResult), id = result.task?.id || result.taskId || result.id
        if (typeof id === 'string' || typeof id === 'number') creates.get(block.tool_use_id).id = clip(String(id), 100)
      }
      if (Array.isArray(row.toolUseResult?.tasks)) setList(row.toolUseResult.tasks, timestamp, 'TaskList')
    }
  }
  return { state, completed, at, cycleAt, summary, summaryTruncated, tasks, tasksAt }
}
