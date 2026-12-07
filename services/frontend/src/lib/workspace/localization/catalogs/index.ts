import { workbenchChrome } from './workbenchChrome'
import { sessionTransfer, explorerActions } from './sessionTransfer'
import { accountBrowser, accountDetails } from './accountBrowser'
import { studio } from './studio'
import { chatControls } from './chatControls'
import { taskSettings } from './taskSettings'
import { projectTasks } from './projectTaskMessages'
import { contentMessages } from './contentMessages'
import { messages as toolContent } from './toolContent'
import { messages as planningContent } from './planningContent'
import { messages as readerContent } from './readerContent'
import { editor } from './editor'
import { workbench } from './workbench'
import { messages as interfaceMessages } from './interfaceMessages'
import { messages as ideSurfaceMessages } from './ideSurfaceMessages'
import { messages as interfaceVocabulary } from './interfaceVocabulary'
export const portuguese: Record<string, string> = { ...accountBrowser, ...accountDetails, ...sessionTransfer, ...explorerActions, ...workbenchChrome }
const authoredEnglishMessages = Object.fromEntries(Object.entries(portuguese).map(([en, pt]) => [pt, en]))
export const english: Record<string, string> = { ...authoredEnglishMessages, ...interfaceMessages, ...ideSurfaceMessages, ...interfaceVocabulary, ...workbench, ...editor, ...toolContent, ...planningContent, ...readerContent, ...contentMessages, ...taskSettings, ...projectTasks, ...chatControls, ...studio }
