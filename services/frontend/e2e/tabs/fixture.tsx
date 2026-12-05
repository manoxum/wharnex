import { createRoot } from 'react-dom/client'
import { setLocalePreference } from '../../src/lib/workspace/localization'
import { TabFixture } from './TabFixture'
setLocalePreference('pt')
createRoot(document.getElementById('root')!).render(<TabFixture/>)
