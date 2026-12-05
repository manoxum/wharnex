import type { CliUsage } from '../../../../lib/engine'
import { formatTokens } from '../../../../lib/engine'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function AccountUsageSummary({ usage }: { usage?: CliUsage }) {
  return <dl className="m-0 flex flex-wrap items-center gap-x-6 gap-y-1">
    {([['Hoje', usage?.today], ['7 dias', usage?.last7d], ['30 dias', usage?.last30d]] as const).map(([label, value]) => <div key={label} className="flex min-w-0 items-baseline gap-2">
      <div className="flex items-baseline gap-2"><dt className="text-whx-label text-whx-soft">{uiText(label)}</dt><dd className="m-0 text-whx-label font-semibold tabular-nums text-whx-text">{value === undefined ? uiText('Indisponível') : formatTokens(value)}</dd></div>
    </div>)}
  </dl>
}
