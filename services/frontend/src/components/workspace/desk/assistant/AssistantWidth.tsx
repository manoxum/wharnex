import { useAssistantWidth } from './useAssistantWidth'

export function AssistantWidthHandle({ control, tool }: { control: ReturnType<typeof useAssistantWidth>; tool: boolean }) {
  return <div role="separator" aria-label="Resize assistant width" aria-orientation="vertical" tabIndex={0}
    aria-valuemin={control.bounds.min} aria-valuemax={control.bounds.max} aria-valuenow={control.width || 380}
    title="Drag left or right to resize assistant"
    className={`absolute inset-y-0 left-0 z-30 w-1.5 cursor-col-resize touch-none select-none rounded-l-xl hover:bg-whx-accent/40 focus-visible:bg-whx-accent/40 focus-visible:outline-none ${tool ? '' : '@max-[659px]/desk:hidden'}`}
    onPointerDown={control.begin} onPointerMove={control.move} onPointerUp={control.finish} onPointerCancel={control.finish} onKeyDown={control.keyboard}/>
}
