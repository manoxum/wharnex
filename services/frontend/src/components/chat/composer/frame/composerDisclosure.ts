import { createContext, useContext } from 'react'

export const ComposerDisclosure = createContext<{ collapsed: boolean; toggle: () => void; id: string } | undefined>(undefined)
export const useComposerDisclosure = () => useContext(ComposerDisclosure)
