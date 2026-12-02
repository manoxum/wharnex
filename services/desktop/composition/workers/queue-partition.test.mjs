import test from 'node:test'
import assert from 'node:assert/strict'
import { readActivityRecoverySource } from '../supervision/activity-recovery-source.mjs'

test('the two pools partition the durable queue: Supervisors take chat-bound work and Workers take everything smaller', async () => {
  const source = await readActivityRecoverySource()

  const workerPool = source.slice(source.indexOf('chatAgentScheduler = new ChatAgentSchedulerClient('), source.indexOf('chatAgentScheduler.start()'))
  assert.match(workerPool, /role: 'worker'/)
  assert.match(workerPool, /execute: \(task, context\) => withTrace\(traceForTask\(task\), \(\) => chatAgentWorkerActivity\.run\(`worker-\$\{Number\(context\?\.worker\) \|\| 0\}`, task\.task_id, \(\) => executeChatAgentTask\(task, context\)\)\)/)

  const supervisorPool = source.slice(source.indexOf('chatSupervisorScheduler = new ChatAgentSchedulerClient('), source.indexOf('chatSupervisorScheduler.start()'))
  assert.match(supervisorPool, /role: 'supervisor'/)
  assert.match(supervisorPool, /execute: \(task, context\) => withTrace\(traceForTask\(task\), \(\) => executeChatSupervisorTask\(task, context\)\)/)
  assert.match(supervisorPool, /workerCount: desiredChatAgentSupervisorSlots, maxWorkers: HARD_MAX_SUPERVISOR_SLOTS/)
  assert.match(supervisorPool, /agentID: chatSupervisorSlotID/)
  // A Supervisor mid-request may claim only its own chat's lane: claiming
  // another conversation is the cross-chat navigation this topology removes.
  assert.match(supervisorPool, /supervisorBindingHeld\(key, entry\)[\s\S]{0,160}fallback_mode: 'resident_only'/)
  assert.match(supervisorPool, /excluded_lanes: \[\.\.\.taken\]\.slice\(0, 32\)/)

  const executeStart = source.indexOf('async function executeChatSupervisorTask(')
  const execute = source.slice(executeStart, source.indexOf('\nasync function executeChatAgentTask(', executeStart))
  for (const type of ['AWAIT_RESPONSE', 'BOT_WRITE', 'RECOVERY_WRITE']) {
    assert.match(execute, new RegExp(`case '${type}'`), `the Supervisor pool must run ${type}`)
  }
  for (const type of ['RENAME_CHAT', 'ORGANIZE_CHAT', 'ARCHIVE_CHAT', 'DELETE_CHAT', 'DELETE_BUNDLE', 'TRANSLATE_MARKDOWN', 'RELEASE_NOTES', 'UI_TEST_RUN', 'TODO_CLASSIFY', 'TITLE_DISCOVER']) {
    assert.doesNotMatch(execute, new RegExp(`case '${type}'`), `${type} is small Worker work and must never reach a Supervisor`)
  }
  // The Worker cadence must not serialize Supervisors. Provider-wide suspension
  // remains checked above and after navigation, but no Worker pacer is touched.
  assert.doesNotMatch(execute, /paceChatGPTWorker(?:Navigation|Submission)/)
  assert.match(execute, /executeChatAgentWrite\(task, entry, key, payload, conversationURL, \{ pacedWorker: false \}\)/)
  assert.doesNotMatch(execute, /executeChatAgentOrchestratorPlan/)
  // Every slot still finishing a request is a free wait, never a charged attempt.
  assert.match(execute, /status: 'waiting', delayMs: CHAT_SUPERVISOR_SLOT_WAIT_MS, observation: true/)
})
