import { createContext, useContext } from 'react'

export const TaskDetailOutlet = createContext<HTMLDivElement | null>(null)
export function useTaskDetailOutlet() { return useContext(TaskDetailOutlet) }
