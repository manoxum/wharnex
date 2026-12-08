const clip = (value, max = 4000) => typeof value === 'string' ? value.slice(0, max) : ''
export { clip }
export function nativeState(value) {
  const state = typeof value === 'string' ? value : value && typeof value === 'object' ? Object.keys(value)[0] : ''
  return ({ running: 'working', initializing: 'working', pending_init: 'working', completed: 'completed', shutdown: 'stopped', not_found: 'unknown', errored: 'failed', interrupted: 'stopped' })[state] || 'unknown'
}
/** Only user-visible messages/tool activity; private reasoning blocks never enter the monitor. */
export function transcript(rows, engine) {
  const messages = []
  let state = 'unknown', at = '', model = '', effort = ''
  const add = (role, text, tool, timestamp) => {
    if (!text || typeof text !== 'string') return
    messages.push({ role, text: clip(text), ...(tool ? { tool: clip(tool, 80) } : {}), at: clip(timestamp, 64) })
  }
  for (const row of rows) {
    const timestamp = row.timestamp || ''
    if (engine === 'codex') {
      const p = row.payload || {}
      if (row.type === 'turn_context') { model = clip(p.model, 80) || model; effort = clip(p.effort, 24) || effort }
      if (row.type === 'event_msg') {
        if (['task_started', 'turn_started'].includes(p.type)) { state = 'working'; at = timestamp }
        if (['task_complete', 'turn_complete'].includes(p.type)) { state = 'completed'; at = timestamp }
        if (p.type === 'turn_aborted') { state = 'stopped'; at = timestamp }
      }
      if (row.type !== 'response_item') continue
      if (p.type === 'message' && ['user', 'assistant'].includes(p.role)) {
        for (const block of p.content || []) if (['input_text', 'output_text', 'text'].includes(block.type)) add(p.role, block.text, undefined, timestamp)
      }
      if (['function_call', 'custom_tool_call'].includes(p.type)) add('tool_call', p.arguments || p.input || p.name, p.name, timestamp)
      if (['function_call_output', 'custom_tool_call_output'].includes(p.type)) add('tool_result', typeof p.output === 'string' ? p.output : JSON.stringify(p.output), undefined, timestamp)
    } else {
      if (!['user', 'assistant'].includes(row.type) || row.isMeta) continue
      const message = row.message || {}
      if (row.type === 'assistant') {
        if (typeof message.model === 'string' && !message.model.startsWith('<')) model = clip(message.model, 80)
        if (typeof row.effort === 'string') effort = clip(row.effort, 24)
      }
      if (row.type === 'assistant' && message.stop_reason === 'end_turn') { state = 'completed'; at = timestamp }
      else if (row.type === 'user' || message.stop_reason === 'tool_use') { state = 'working'; at = timestamp }
      if (typeof message.content === 'string') add(row.type, message.content, undefined, timestamp)
      else for (const block of message.content || []) {
        if (block.type === 'text') add(row.type, block.text, undefined, timestamp)
        if (block.type === 'tool_use') add('tool_call', JSON.stringify(block.input || {}), block.name, timestamp)
        if (block.type === 'tool_result') add('tool_result', typeof block.content === 'string' ? block.content : (block.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('\n'), undefined, timestamp)
      }
    }
  }
  let bytes = 0
  const bounded = []
  for (const message of messages.slice(-160).reverse()) {
    bytes += Buffer.byteLength(message.text)
    if (bytes > 256 * 1024) break
    bounded.unshift(message)
  }
  return { messages: bounded, state, at, model, effort, truncated: bounded.length < messages.length }
}
export function collabStates(rows) {
  const states = new Map()
  for (const row of rows) {
    if (row.type !== 'event_msg') continue
    const p = row.payload || {}, at = row.timestamp || ''
    const save = (id, status) => { if (id) states.set(id, { state: nativeState(status), at }) }
    if (p.type === 'collab_agent_spawn_end') save(p.new_thread_id, p.status)
    if (['collab_agent_interaction_end', 'collab_resume_end', 'collab_close_end'].includes(p.type)) save(p.receiver_thread_id, p.status)
    if (p.type === 'collab_waiting_end') {
      for (const [id, status] of Object.entries(p.statuses || {})) save(id, status)
      for (const agent of p.agent_statuses || []) save(agent.thread_id, agent.status)
    }
    if (p.type === 'sub_agent_activity') save(p.agent_thread_id, ({ started: 'running', interacted: 'running', completed: 'completed', interrupted: 'interrupted' })[p.kind])
  }
  return states
}
