import { translate as uiText } from '../../../lib/workspace/localization'
import { displayPercent, formatReset, type CliUsageLimit, type UsageView } from '../../../lib/engine'

const RADIUS = 24
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** A rate-limit window as a ring: it shifts from accent to warning to danger as the account nears its limit. */
export function RingMeter({ label, limit, view = 'remaining' }: { label: string; limit: CliUsageLimit | null | undefined; view?: UsageView }) {
  if (!limit) return null
  const percent = displayPercent(limit.usedPercent, view)
  // The warning colours follow how much is used, so they mean the same in both views.
  const used = Math.max(0, Math.min(100, limit.usedPercent))
  const tone = used >= 90 ? 'var(--theme-danger, #e5584f)' : used >= 70 ? 'var(--theme-warning, #e0a43a)' : 'var(--theme-accent, #4f8cff)'
  return <div className="flex min-w-0 flex-1 items-center gap-3" role="meter" aria-label={uiText(label)} aria-valuetext={`${percent}% ${uiText(view === 'remaining' ? 'Restante' : 'Usado').toLocaleLowerCase()}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
    <svg width="60" height="60" viewBox="0 0 60 60" className="shrink-0" aria-hidden="true">
      <circle cx="30" cy="30" r={RADIUS} fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="6"/>
      <circle cx="30" cy="30" r={RADIUS} fill="none" stroke={tone} strokeWidth="6" strokeLinecap="round" transform="rotate(-90 30 30)"
        strokeDasharray={`${(percent / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}/>
      <text x="30" y="34" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor">{Math.round(percent)}%</text>
    </svg>
    <div className="min-w-0 leading-tight"><strong className="block text-whx-label font-medium text-whx-text">{uiText(label)}</strong>
      <small className="block truncate text-whx-caption text-whx-faint">{uiText(view === 'remaining' ? 'Restante' : 'Usado').toLocaleLowerCase()}{limit.resetsAt ? ` · ${formatReset(limit.resetsAt)}` : ''}</small></div>
  </div>
}

/** Daily token bars for the last two weeks; today is highlighted. */
export function UsageSpark({ days }: { days: Array<{ date: string; tokens: number }> }) {
  const recent = days.slice(-14)
  if (recent.length < 2) return null
  const peak = Math.max(1, ...recent.map((entry) => entry.tokens))
  return <div className="flex h-10 items-end gap-[3px]" aria-hidden="true">
    {recent.map((entry, index) => <div key={entry.date} title={`${entry.date} · ${entry.tokens}`}
      className={`w-full min-w-1 rounded-[3px] ${index === recent.length - 1 ? 'bg-whx-accent' : 'bg-whx-accent/40'}`} style={{ height: `${Math.max(8, (entry.tokens / peak) * 100)}%` }}/>)}
  </div>
}
