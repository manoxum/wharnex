import { createContext, useContext } from 'react'
type AssistantPresentation = { active: boolean; headerOutlet: HTMLElement | null }
export const EditorAssistantContext = createContext<AssistantPresentation>({ active: false, headerOutlet: null })
export function useEditorAssistant() { return useContext(EditorAssistantContext).active }
export function useEditorAssistantOutlet() { return useContext(EditorAssistantContext).headerOutlet }
