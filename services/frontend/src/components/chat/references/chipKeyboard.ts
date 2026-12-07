import type { KeyboardEvent } from 'react'

export function handleReferenceActionKey(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLButtonElement) || !event.target.dataset.directiveChipAction) return false

  // Let the button handle its native keyboard click without handing Enter to Quill.
  event.stopPropagation()
  return true
}
