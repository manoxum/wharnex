import { insightCard, insightLayout, insightMetrics, insightRow } from './contributions'
import { SkeletonBlock, SkeletonLine } from '../../presentation/chrome/Skeleton'

export function GitContributorsSkeleton({ repositoryLabel }: { repositoryLabel?: string }) {
  const label = repositoryLabel ? `A calcular contribuições do repositório: ${repositoryLabel}` : 'A calcular contribuições do repositório'
  return <section className={insightLayout} aria-busy="true" aria-label={label}>
    <div className="flex items-start justify-between gap-2 [&>div]:grid [&>div]:w-1/2 [&>div]:gap-2">
      <div><SkeletonLine width="34%"/><SkeletonLine width="58%"/></div>
      <SkeletonBlock width={28} height={20}/>
    </div>
    <div className={`git-contributor-summary ${insightMetrics}`}>
      {[0, 1, 2].map((index) => <div key={index} className={insightCard}><SkeletonLine width="38%"/><SkeletonLine width="72%"/></div>)}
    </div>
    <div className={`git-contribution-calendar-card ${insightCard}`}>
      <div className="flex items-start justify-between gap-2 [&>div]:grid [&>div]:gap-2"><div><SkeletonLine width={164}/><SkeletonLine width={210}/></div><SkeletonLine width={94}/></div>
      <SkeletonBlock height={112}/>
    </div>
    <div className={`git-contribution-chart-card ${insightCard}`}>
      <div className="flex items-start justify-between gap-2 [&>div]:grid [&>div]:gap-2"><div><SkeletonLine width={132}/><SkeletonLine width={96}/></div></div>
      <SkeletonBlock height={132}/>
      <div className="flex justify-between"><SkeletonLine width={46}/><SkeletonLine width={46}/></div>
    </div>
    <div className="min-w-0 rounded-lg border border-whx-border-soft bg-whx-surface @container/ranking">
      <div className="p-3"><SkeletonLine width={176}/></div>
      <ol className="m-0 list-none p-0">
        {[0, 1].map((index) => <li key={index} className={`git-contributor-card ${insightRow}`}>
          <div className="flex min-w-0 items-center gap-2">
            <SkeletonBlock width={28} height={28}/>
            <div className="grid flex-1 gap-1"><SkeletonLine width="56%"/><SkeletonLine width="88%"/></div>
          </div>
          <div className="grid justify-items-end gap-1"><SkeletonLine width={64}/><SkeletonLine width={52}/></div>
          <div className="col-span-full @min-[420px]/ranking:col-span-1"><SkeletonBlock height={36}/></div>
        </li>)}
      </ol>
    </div>
  </section>
}
