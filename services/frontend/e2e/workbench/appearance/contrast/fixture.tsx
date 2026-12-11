import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { KnowledgeFilters } from '../../../../src/components/project/knowledge/catalog/KnowledgeFilters'
import { applyUIPreferences } from '../../../../src/lib/workspace/preferences/uiPreferences'
import { setLocalePreference } from '../../../../src/lib/workspace/localization'
import '../../../../src/styles/index.css'

setLocalePreference('en')
applyUIPreferences({ theme: 'jetbrains-darcula', accent: 'brand' })
export function Fixture() {
  const [query, setQuery] = useState('')
  return <main className="w-[min(340px,100vw)] bg-whx-bg"><KnowledgeFilters query={query} onQuery={setQuery} category="" onCategory={() => undefined}
    categories={[]} labels={{ conflict_resolution: 'Conflicts', patch_strategy: 'Patches', execution_repair: 'Repair', verification: 'Verification', runtime_environment: 'Runtime', protocol_transport: 'Protocol', product_domain: 'Domain', general: 'General' }} consolidate={() => undefined} disabled={false} pending={false} preparing={false}/></main>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
