import { createRoot } from 'react-dom/client'
import '../../src/styles/index.css'
import { CodexFixture } from './CodexFixture'
import { installCompletionObserver } from './completionBridge'
import { installFixtureTransport } from '../cli/fixtureTransport'
import { adoptCliAccounts, renameCliAccount } from '../../src/lib/engine/profiles/registry'
import { setLocalePreference } from '../../src/lib/workspace/localization'

installFixtureTransport()
installCompletionObserver()
setLocalePreference('pt')
if (location.search.includes('quota')) { adoptCliAccounts('codex', ['account-123e4567-e89b-12d3-a456-426614174099']); renameCliAccount('codex', 'account-123e4567-e89b-12d3-a456-426614174099', 'Segunda conta') }
createRoot(document.getElementById('root')!).render(<CodexFixture/>)
