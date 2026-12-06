import type { CliEngine } from '../contracts'

/** Account ownership is optional only for persisted holds from earlier Desktop versions. */
export type CliHold = { kind: 'paused'; since: number } | { kind: 'limit'; engine?: CliEngine; accountId?: string; since: number; message: string; resetAt?: number }
/** The last limit notice a chat's terminal printed, kept after its hold clears so a redraw of the same line is not read as a new stop. */
export type CliLimitNotice = { message: string; resetAt?: number }
