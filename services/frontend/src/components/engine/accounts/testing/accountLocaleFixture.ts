import { beforeEach } from 'vitest'
import { setLocalePreference } from '../../../../lib/workspace/localization'

/** The account suites assert Portuguese labels explicitly, independently of the app default. */
export function registerPortugueseAccountFixture() { beforeEach(() => setLocalePreference('pt')) }
