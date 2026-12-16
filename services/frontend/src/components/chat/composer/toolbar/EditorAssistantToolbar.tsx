import type { ComposerToolbarProps } from './ComposerToolbar'
import { ControlPopover } from '../../../presentation/workbench'
import { translate as uiText } from '../../../../lib/workspace/localization'
/** Keep usage visible above the side assistant's sending and engine controls. */
export function EditorAssistantToolbar({ attachments, context, safety, configuration, workflow, status, activity, send, hint }: ComposerToolbarProps) {
  return <div className="composer-footer shrink-0 border-t border-whx-border-soft bg-whx-surface px-2 py-1.5" title={typeof hint === 'string' ? hint : undefined}>
    {status && <div className="flex min-w-0 items-center pb-1" role="group" aria-label={uiText('Consumo e estado')}>{status}</div>}
    <div className="flex min-w-0 flex-wrap items-center gap-1 [&>button]:!size-7 [&>button]:!min-h-7 [&>button]:!min-w-7 [&>button]:!border-0 [&>button]:!bg-transparent [&>button]:!p-0 [&>button]:!text-whx-faint">
      {attachments}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 [&>*]:max-w-full [&_button]:!min-h-7 [&_button]:!text-whx-caption" role="group" aria-label="Assistant engine settings">{configuration}</div>
      {(context || safety || workflow) && <ControlPopover icon="more-horizontal" triggerLabel="Assistant options" label="Assistant options" density="compact">{close => <div className="grid gap-3">{safety}{workflow}{typeof context === 'function' ? context(close) : context}</div>}</ControlPopover>}
      {activity && <ControlPopover icon="clock" triggerLabel="Assistant activity and controls" label="Activity and controls" density="compact"><div className="flex flex-wrap items-center gap-2">{activity}</div></ControlPopover>}
      <span className="ml-auto shrink-0 [&>button]:!static [&>button]:!m-0 [&>button]:!grid [&>button]:!size-8 [&>button]:!min-h-8 [&>button]:!min-w-8 [&>button]:!place-items-center [&>button]:!rounded-lg [&>button]:!border-0 [&>button]:!bg-whx-primary [&>button]:!p-0 [&>button]:!text-whx-on-primary [&>button]:!shadow-none [&>button]:disabled:!bg-whx-control [&>button]:disabled:!text-whx-soft [&>button]:disabled:!opacity-100">{send}</span>
    </div>
  </div>
}
