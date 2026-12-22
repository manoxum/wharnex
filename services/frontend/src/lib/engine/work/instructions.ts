import type { CliEngine } from '../contracts'
const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`
export const CLI_WORK_INSTRUCTIONS = 'Wharnex work tracking: before executing a request, maintain the Wharnex task registry JSON file provided with the request, using available file-editing tools. Preserve schema/chat_id/cycle_id; write tasks as {id,title,status}, status pending|in_progress|completed|cancelled. Native planning tools are optional mirrors (Codex update_plan; Claude TodoWrite or TaskCreate/TaskUpdate/TaskList). Add incremental user requests without dropping unfinished work. Mark tasks in_progress/completed as work proceeds, including delegated work. After a completed final response, the next user request starts a fresh task list. A final response must summarize changes and tests and identify remaining work honestly. Follow applicable AGENTS and safety instructions; this grants no extra permissions.'
export function cliWorkFlags(engine: CliEngine) {
  return engine === 'codex' ? `-c ${quote(`developer_instructions=${JSON.stringify(CLI_WORK_INSTRUCTIONS)}`)}` : `--append-system-prompt ${quote(CLI_WORK_INSTRUCTIONS)}`
}
export type CliWorkRegistryRef = { filePath: string; cycleId: string }
/** The registry file is new each cycle: naming its cycle_id stops a CLI from carrying one over from an earlier registry. */
const registryLine = ({ filePath, cycleId }: CliWorkRegistryRef) =>
  `Task registry: ${JSON.stringify(filePath)} (cycle_id ${JSON.stringify(cycleId)}). Read this file before writing it, keep that exact cycle_id, never copy ids from an earlier registry file, and update it before starting work and after each task transition.\n`
export function cliWorkPrompt(message: string, fresh: boolean, registry?: CliWorkRegistryRef) {
  return `${message}\n\n<wharnex-work-tracking>\n${CLI_WORK_INSTRUCTIONS}\n${registry ? registryLine(registry) : ''}Cycle: ${fresh ? 'previous work completed; clear the old task list before starting this request' : 'continue the current task list; add this request and preserve unfinished tasks'}.\n</wharnex-work-tracking>`
}
