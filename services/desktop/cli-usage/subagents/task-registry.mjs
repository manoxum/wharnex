import path from 'node:path'
import { projectStateDirectory } from '../../project/state/location.mjs'
import { realpath, open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { noLinks, UUID } from '../session-transfer/index.mjs'
const allowed = new Set(['pending', 'in_progress', 'completed', 'cancelled'])
const synonyms = { todo: 'pending', 'to-do': 'pending', open: 'pending', not_started: 'pending', 'in-progress': 'in_progress', inprogress: 'in_progress', doing: 'in_progress', active: 'in_progress',
  done: 'completed', complete: 'completed', finished: 'completed', canceled: 'cancelled', skipped: 'cancelled' }
/** Models often write numeric ids or `done`/`todo`; accept those spellings of the same four states, nothing else. */
const status = (value) => { const key = typeof value === 'string' ? value.trim().toLowerCase().replaceAll(' ', '_') : ''; return allowed.has(key) ? key : synonyms[key] }
const registryStartedAt = (fileName) => Date.parse(fileName.replace(
  /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2}\.\d{3})-wharnex-tasks\.json$/,
  '$1-$2-$3T$4:$5:$6Z',
))
/** Only the registered Wharnex task-data filename may be read; never a caller-supplied arbitrary path. */
export async function applyTaskRegistry(registry, project, work, projectSlug, home) {
  if (!registry) return
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(registry.chatId || '') || !UUID.test(registry.cycleId || '') || !/^\d{8}-\d{6}\.\d{3}-wharnex-tasks\.json$/.test(registry.fileName || '') || !path.isAbsolute(registry.projectPath || '')) throw new Error('Registo de tarefas inválido.')
  work.registryId = registry.cycleId
  try {
    const root = await realpath(registry.projectPath)
    if ((project && await realpath(project) !== root) || (projectSlug && root.replace(/[^A-Za-z0-9]/g, '-') !== projectSlug)) throw new Error('Outro projeto')
    const file = path.join(await projectStateDirectory(root, home), 'cli-attachments', registry.chatId, registry.fileName)
    await noLinks(file)
    const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    let data
    try {
      const stat = await fd.stat()
      if (!stat.isFile() || stat.size > 128 * 1024) throw new Error('Limite do registo')
      const bytes = Buffer.alloc(128 * 1024 + 1)
      let size = 0
      while (size < bytes.length) { const result = await fd.read(bytes, size, bytes.length - size, size); if (!result.bytesRead) break; size += result.bytesRead }
      if (size > 128 * 1024) throw new Error('Limite do registo')
      data = JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(bytes.subarray(0, size)))
      work.registryUpdatedAt = stat.mtimeMs
    } finally { await fd.close() }
    if (data.schema !== 'wharnex.cli-tasks/v1' || data.chat_id !== registry.chatId || !Array.isArray(data.tasks) || data.tasks.length > 100) throw new Error('Identidade do registo')
    if (data.cycle_id !== registry.cycleId) { work.taskError = 'O cycle_id do ficheiro de tarefas foi alterado; o cycle_id original tem de ser preservado.'; return }
    work.registryPath = file
    const ids = new Set()
    const tasks = data.tasks.map((task) => {
      const id = typeof task?.id === 'number' && Number.isSafeInteger(task.id) ? String(task.id) : task?.id
      const title = typeof task?.title === 'string' ? task.title.trim().slice(0, 500) : ''
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id) || ids.has(id) || !title || !status(task.status)) throw new Error('Tarefa inválida')
      ids.add(id)
      return { id, title, status: status(task.status), source: 'WharnexTodo' }
    })
    // An empty seed is not evidence that native planning tools produced no tasks.
    const nativeIsCurrent = work.tasks?.length && Date.parse(work.tasksAt) >= registryStartedAt(registry.fileName)
    if (tasks.length || !nativeIsCurrent) {
      work.tasks = tasks; work.tasksAt = new Date(work.registryUpdatedAt).toISOString()
    }
  } catch { work.taskError = 'A aguardar um ficheiro de tarefas válido; os últimos estados foram mantidos.' }
}
