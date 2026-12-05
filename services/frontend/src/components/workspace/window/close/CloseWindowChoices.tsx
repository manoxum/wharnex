import { translate as uiText } from '../../../../lib/workspace/localization'
import { CloseDecisionChoices } from '../../../presentation/dialogs'
import { closeChoices, type DesktopCloseChoice } from './closeChoices'
export function CloseWindowChoices({ value, busy, onChange }: { value: DesktopCloseChoice; busy: boolean; onChange: (value: DesktopCloseChoice) => void }) {
  return <CloseDecisionChoices label="When closing Wharnex" value={value} busy={busy} onChange={onChange} choices={closeChoices.map(choice => ({ ...choice, label: uiText(choice.label) }))}/>
}
