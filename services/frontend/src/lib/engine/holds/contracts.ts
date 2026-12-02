import type { CliEngine } from '../contracts'

/** Account ownership is optional only for persisted holds from earlier Desktop versions. */
export type CliHold = { kind: 'paused'; since: number } | { kind: 'limit'; engine?: CliEngine; accountId?: string; since: number; message: string; resetAt?: number }
