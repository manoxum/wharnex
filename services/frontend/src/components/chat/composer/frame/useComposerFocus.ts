import { useEffect, useRef, type FocusEvent } from 'react'

/** One local accent when entering the composer; internal navigation stays quiet. */
export function useComposerFocus() {
  const highlight = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | undefined>(undefined)
  useEffect(() => () => animation.current?.cancel(), [])

  const onFocusCapture = (event: FocusEvent<HTMLFormElement>) => {
    const previous = event.relatedTarget
    if (previous instanceof Node && event.currentTarget.contains(previous)) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    animation.current?.cancel()
    animation.current = highlight.current?.animate?.(
      [{ opacity: 0 }, { opacity: 0.65, offset: 0.25 }, { opacity: 0 }],
      { duration: 420, easing: 'ease-out' },
    )
  }
  return { highlight, onFocusCapture }
}
