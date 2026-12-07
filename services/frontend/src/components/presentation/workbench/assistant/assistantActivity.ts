import { createContext } from 'react'
import type { WorkScope } from '../../../../lib/engine/work'

export type AssistantActivitySource = {
  working: boolean
  completed: boolean
  cli?: WorkScope & { paused?: boolean }
}

export const AssistantActivityContext = createContext<AssistantActivitySource | undefined>(undefined)
