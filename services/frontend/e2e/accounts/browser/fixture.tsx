import { createRoot } from 'react-dom/client'
import { CliAccountsDrawer } from '../../../src/components/engine/accounts/CliAccountsDrawer'
import { adoptCliAccounts, renameCliAccount } from '../../../src/lib/engine/profiles'
import { applyUIPreferences } from '../../../src/lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../src/lib/workspace/localization'
import '../../../src/styles/index.css'

setLocalePreference(new URLSearchParams(location.search).get('locale') === 'en' ? 'en' : 'pt')
applyUIPreferences({ theme: 'jetbrains-darcula', scale: 1 })
adoptCliAccounts('codex', ['account-11111111-1111-4111-8111-111111111111', 'account-22222222-2222-4222-8222-222222222222'])
renameCliAccount('codex', 'account-11111111-1111-4111-8111-111111111111', 'long-account-name-for-work@example.test')
renameCliAccount('codex', 'account-22222222-2222-4222-8222-222222222222', 'Personal')
window.wharnessDesktop = { cliUsage: {
  accounts: async () => ['default', 'account-11111111-1111-4111-8111-111111111111', 'account-22222222-2222-4222-8222-222222222222'],
  read: async (engine: string, accountId: string) => ({ engine, accountId, loggedIn: true, plan: { id: 'plus' }, today: 1500, last7d: 12500, last30d: 45000, observedAt: new Date().toISOString(), days: [1, 2, 3, 4, 5, 6, 7].map(day => ({ date: `2026-12-0${day}`, tokens: day * 1000 })), scannedFiles: 3, truncated: false, limits: { primary: new URLSearchParams(location.search).has('single') ? null : { usedPercent: 20, windowMinutes: 300, resetsAt: null }, secondary: { usedPercent: 91, windowMinutes: 10080, resetsAt: Math.floor(Date.now() / 1000) + 41 * 3600 } } }),
} } as unknown as WharnessDesktopBridge
createRoot(document.getElementById('root')!).render(<main className="flex h-screen flex-col bg-whx-bg text-whx-text"><CliAccountsDrawer activeEngine="codex" onUseAccount={() => undefined}/></main>)
