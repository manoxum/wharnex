import { createContext } from 'react'

/** A shell-managed tool places its existing header actions in one shared bar. */
export const PanelActionsTarget = createContext<HTMLElement | null>(null)
export const ManagedHeaderActions = createContext(false)
