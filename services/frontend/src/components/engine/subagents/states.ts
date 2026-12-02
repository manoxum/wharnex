import type { NativeAgentState } from '../../../lib/engine/subagents'
export const stateLabels: Record<NativeAgentState, string> = { working: 'A trabalhar', completed: 'Concluído', stopped: 'Interrompido', failed: 'Falhou', unknown: 'Estado não confirmado' }
