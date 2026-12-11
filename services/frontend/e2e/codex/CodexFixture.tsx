import { CliFixture } from '../cli/CliFixture'
import { CompletionObserver } from './CompletionObserver'
export function CodexFixture() {
  return <>{location.search.includes('notifications') && <CompletionObserver/>}<CliFixture/></>
}
