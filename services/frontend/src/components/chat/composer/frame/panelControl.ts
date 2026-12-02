import { createContext } from 'react'

/** A containing pane can own disclosure and geometry without remounting the editor. */
export const ComposerPanelControl = createContext<{ collapsed: boolean; toggle: () => void } | undefined>(undefined)
