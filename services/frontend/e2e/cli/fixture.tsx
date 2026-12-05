import { createRoot } from 'react-dom/client'
import '../../src/styles/index.css'
import { installFixtureTransport } from './fixtureTransport'
import { CliFixture } from './CliFixture'
import { WhxControlsFixture } from './WhxControlsFixture'
import { setLocalePreference } from '../../src/lib/workspace/localization'

installFixtureTransport()
setLocalePreference('pt')
document.documentElement.dataset.theme = 'dark'
document.body.style.margin = '0'
createRoot(document.getElementById('root')!).render(location.search.includes('whx') ? <WhxControlsFixture/> : <CliFixture/>)
