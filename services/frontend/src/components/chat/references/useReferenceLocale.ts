import { useEffect, type RefObject } from 'react'
import { subscribeLocale } from '../../../lib/workspace/localization'
import { applyReferenceActionLabels } from './referenceActionLabels'

export function useReferenceLocale(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => subscribeLocale(() => {
    root.current?.querySelectorAll<HTMLElement>('[data-directive-chip]').forEach(applyReferenceActionLabels)
  }), [root])
}
