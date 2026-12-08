import { translate as uiText, formatMessage } from "../../../../lib/workspace/localization"
import { interfaceLocale } from '../../../../lib/workspace/localization'
import type { GitContributor, GitContributorsOverview } from '../../../../types'
import { Icon, type IconName } from '../../../presentation/chrome/Icon'
import { StatusBadge } from '../../../presentation/workbench'
import { ContributionAreaChart, ContributionCalendar } from './ContributionCharts'
import { contributorInitials, formatCommitDate, shortContributionDate } from './contributionModel'
import { insightCard, insightLayout, insightMetrics, insightRow } from './contributionLayout'

const formatCount = (value: number) => new Intl.NumberFormat(interfaceLocale()).format(value)

export function ContributionDashboard({ overview, repositoryLabel }: { overview: GitContributorsOverview; repositoryLabel?: string }) {
  const chartWeeks = overview.weeks.slice(-52)
  const activeWeeks = overview.weeks.filter((week) => week.commits > 0).length
  const start = chartWeeks[0]?.started_at
  const end = chartWeeks.at(-1)?.started_at
  return <section className={insightLayout}>
    <header className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="!m-0 !text-whx-title !font-semibold !text-whx-text">{uiText("Contribuidores")}</h3>
        {repositoryLabel && <p className="!m-0 truncate !text-whx-caption !text-whx-faint" title={repositoryLabel}>{repositoryLabel}</p>}
      </div>
      {overview.truncated && <StatusBadge tone="warning" icon="info">{uiText("Amostra limitada")}</StatusBadge>}
    </header>
    <dl className={insightMetrics} aria-label={uiText("Resumo de contribuições")}>
      <Metric icon="agent" label={uiText("Contribuidores")} value={overview.contributors.length}/>
      <Metric icon="git" label={uiText("Commits")} value={overview.total_commits}/>
      <Metric icon="history" label={uiText("Semanas ativas")} value={activeWeeks}/>
    </dl>
    <div className="grid min-w-0 gap-3 @min-[1000px]/contributions:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"><ContributionCalendar days={overview.days ?? []}/>
    <section className={insightCard}>
      <header className="flex flex-wrap items-baseline justify-between gap-1">
        <h4 className="!m-0 !text-whx-label !font-semibold !text-whx-text">{uiText("Atividade de commits")}</h4>
        <span className="text-whx-caption text-whx-faint">{uiText(chartWeeks.length < overview.weeks.length ? 'Últimas 52 semanas' : 'Histórico semanal')}</span>
      </header>
      <ContributionAreaChart values={chartWeeks.map((week) => week.commits)} ariaLabel={formatMessage('Commits por semana em {count} semanas', { count: chartWeeks.length })}/>
      <div className="flex justify-between gap-2 text-whx-caption text-whx-faint"><span>{start && shortContributionDate(start)}</span><span>{end && shortContributionDate(end)}</span></div>
    </section>
    </div>
    <section className="@container/ranking min-w-0 rounded-lg border border-whx-border-soft bg-whx-surface">
      <h4 className="!m-0 px-3 py-2 !text-whx-label !font-semibold !text-whx-text">{uiText("Ranking")}</h4>
      <ol aria-label={uiText("Contribuidores por commits")} className="git-contributor-ranking m-0 list-none p-0">
        {overview.contributors.map((contributor) => <Contributor key={`${contributor.email}:${contributor.name}`} contributor={contributor}/>)}
      </ol>
    </section>
  </section>
}

function Metric({ icon, label, value }: { icon: IconName; label: string; value: number }) {
  return <div className="relative grid min-w-0 gap-1 border-b border-whx-border-soft py-3 pl-8 pr-2.5">
    <dt className="row-start-2 text-whx-caption text-whx-faint"><span className="absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true"><Icon name={icon} size={16}/></span>{label}</dt>
    <dd className="row-start-1 m-0 font-mono text-whx-title font-semibold leading-none text-whx-text">{formatCount(value)}</dd>
  </div>
}

function Contributor({ contributor }: { contributor: GitContributor }) {
  const name = contributor.name || contributor.email || uiText('Autor desconhecido')
  const detail = formatMessage('{email} · última contribuição {date}', { email: contributor.email || uiText('sem email'), date: formatCommitDate(contributor.last_commit_at) })
  return <li className={insightRow}>
    <div className="flex min-w-0 items-center gap-2">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-accent-soft font-mono text-whx-caption font-semibold text-whx-accent" aria-hidden="true">{contributorInitials(contributor.name)}</span>
      <div className="grid min-w-0"><strong className="truncate text-whx-label text-whx-text" title={name}>{name}</strong><span className="truncate text-whx-caption text-whx-faint" title={detail}>{detail}</span></div>
    </div>
    <div className="grid justify-items-end gap-0.5 whitespace-nowrap text-whx-caption">
      <strong className="text-whx-soft">{formatCount(contributor.commits)} {uiText("commits")}</strong>
      <span className="font-mono"><span className="text-whx-success">+{formatCount(contributor.additions)}</span> <span className="text-whx-danger">−{formatCount(contributor.deletions)}</span></span>
    </div>
    <div className="col-span-full min-w-0 @min-[420px]/ranking:col-span-1"><ContributionAreaChart compact values={contributor.weekly_commits.slice(-52)} ariaLabel={formatMessage('Atividade semanal de {name}', { name })}/></div>
  </li>
}
