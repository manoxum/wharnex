import type { CliTaskRegistry } from './registry'
import type { CliBaseline } from './baseline'
import type { CliEngine } from '../contracts'
export type CliTask = { id: string; title: string; status: 'pending' | 'in_progress' | 'completed' | 'cancelled'; source: string }
export type NativeWork = { state: 'unknown' | 'working' | 'idle'; completed: boolean; at: string; cycleAt: string; summary: string; summaryTruncated: boolean; tasks: CliTask[]; tasksAt: string; live?: boolean; registryId?: string; registryUpdatedAt?: number; registryPath?: string; taskError?: string }
export type WorkScope = { chatId: string; engine: CliEngine; accountId?: string }
export type WorkView = { native?: NativeWork; state: NativeWork['state']; tasks: CliTask[]; summary: string; boundary: number; source: 'native' | 'operator'; error?: string; revision: number; baseline?: CliBaseline; registry?: CliTaskRegistry }
