import type { DirectiveKind } from '../../../lib/chat/composer/composerDirectives'
export function referenceTone(kind: DirectiveKind) {
  if (kind === 'ref') return 'bg-whx-info/10 text-whx-info'
  if (kind === 'attach' || kind === 'todo') return 'bg-whx-warning/10 text-whx-warning'
  if (kind === 'see') return 'bg-whx-success/10 text-whx-success'
  return 'bg-whx-primary/10 text-whx-primary'
}
export const referenceChipClass = 'group/reference-token !relative !inline-flex !h-7 !min-h-7 !max-w-[min(440px,calc(100vw-96px))] !min-w-0 !flex-row !flex-nowrap !items-center !gap-0 !overflow-hidden !rounded-md !border !border-transparent !bg-whx-primary/10 !px-1.5 !py-0 !align-middle !text-whx-primary !shadow-none !whitespace-nowrap !leading-none !mx-1 cursor-pointer select-none transition-colors hover:!border-whx-primary/25 hover:!bg-whx-primary/15 [&>span[contenteditable=false]]:!inline-flex [&>span[contenteditable=false]]:!min-w-0 [&>span[contenteditable=false]]:!flex-row [&>span[contenteditable=false]]:!flex-nowrap [&>span[contenteditable=false]]:!items-center [&>span[contenteditable=false]]:!gap-1'
export const referenceLabelClass = '!block !min-w-0 !max-w-[28ch] !flex-[0_1_auto] !truncate !font-sans !text-whx-label !font-medium !leading-5 !text-whx-primary'
export const referenceActionClass = '!grid !size-4 !min-h-0 !min-w-0 !shrink-0 !place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-faint !shadow-none !leading-none !opacity-0 group-hover/reference-token:!opacity-100 group-focus-within/reference-token:!opacity-100 hover:!bg-whx-primary/10 hover:!text-whx-primary focus-visible:!outline-whx-focus transition-opacity'
