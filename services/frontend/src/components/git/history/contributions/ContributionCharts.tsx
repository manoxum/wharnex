import type { GitContributionDay } from '../../../../types'
import { buildContributionCalendar, CONTRIBUTION_CALENDAR_WEEKS } from './contributionModel'
import { insightCard } from './contributionLayout'

const contributionTones = [
  'bg-whx-muted',
  'bg-[color-mix(in_srgb,var(--theme-success)_26%,var(--theme-surface))]',
  'bg-[color-mix(in_srgb,var(--theme-success)_45%,var(--theme-surface))]',
  'bg-[color-mix(in_srgb,var(--theme-success)_68%,var(--theme-surface))]',
  'bg-whx-success',
]

export function ContributionCalendar({ days }: { days: GitContributionDay[] }) {
  const calendar = buildContributionCalendar(days)
  return <section className={insightCard} aria-label="Mapa de contribuições">
    <header className="flex flex-wrap items-baseline justify-between gap-1">
      <h4 className="!m-0 !text-whx-body !font-semibold !text-whx-text">Mapa de contribuições</h4>
      <span className="text-whx-caption text-whx-faint">{calendar.total.toLocaleString('pt-PT')} contribuições · {CONTRIBUTION_CALENDAR_WEEKS} semanas</span>
    </header>
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[27rem] grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1" role="img" aria-label={`Calendário de contribuições de ${calendar.firstDate} a ${calendar.lastDate}`}>
        <div className="col-start-2 grid grid-cols-[repeat(53,minmax(0,1fr))] gap-0.5 text-whx-caption text-whx-faint" aria-hidden="true">
          {calendar.months.map((month) => <span key={month.column} style={{ gridColumn: month.column }}>{month.label}</span>)}
        </div>
        <div className="grid h-full grid-rows-7 items-center text-whx-caption leading-none text-whx-faint" aria-hidden="true">
          <span className="row-start-1">Seg</span><span className="row-start-3">Qua</span><span className="row-start-5">Sex</span>
        </div>
        <div className="grid grid-flow-col auto-cols-fr grid-rows-7 gap-0.5" aria-hidden="true">
          {calendar.cells.map((cell) => <span key={cell.key} className={`git-contribution-day h-2.5 rounded-xs ${contributionTones[cell.level]}`} title={`${cell.key} · ${cell.commits} commit(s) · +${cell.additions} −${cell.deletions}`}/>)}
        </div>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-1 text-whx-caption text-whx-faint" aria-hidden="true">
      Menos {contributionTones.map((tone) => <i key={tone} className={`size-2.5 rounded-xs ${tone}`}/>)} Mais
    </div>
  </section>
}

export function ContributionAreaChart({ values, ariaLabel, compact = false }: { values: number[]; ariaLabel: string; compact?: boolean }) {
  const width = 640
  const height = compact ? 56 : 140
  const baseline = height - 6
  const top = 8
  const series = values.length ? values : [0]
  const max = Math.max(1, ...series)
  const points = series.map((value, index) => [
    series.length === 1 ? width / 2 : (index / (series.length - 1)) * width,
    baseline - (value / max) * (baseline - top),
  ])
  const coordinates = points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')
  const filled = `M ${points[0][0]} ${baseline} L ${coordinates} L ${points.at(-1)![0]} ${baseline} Z`
  return <svg className={`git-contribution-area-chart ${compact ? 'h-9 w-full text-whx-warning' : 'h-32 w-full text-whx-success'}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} preserveAspectRatio="none">
    {!compact && [1 / 3, 2 / 3, 1].map((fraction) => {
      const y = top + (baseline - top) * fraction
      return <line key={fraction} x1="0" y1={y} x2={width} y2={y} className="stroke-whx-border-soft" vectorEffect="non-scaling-stroke"/>
    })}
    <path d={filled} fill="currentColor" className={compact ? 'opacity-10' : 'opacity-25'}/>
    <path d={`M ${coordinates}`} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    {points.length === 1 && <circle cx={points[0][0]} cy={points[0][1]} r={4} fill="currentColor"/>}
  </svg>
}
