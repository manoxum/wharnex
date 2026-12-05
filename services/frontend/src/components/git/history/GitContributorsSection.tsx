import { useEffect, useState } from 'react'
import type { GitContributorsOverview } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { GitContributorsSkeleton } from './GitContributorsSkeleton'

import { EmptyState } from '../../presentation/workbench'
import { ContributionDashboard, insightLayout } from './contributions'

export function GitContributorsSection({ sessionId, repository, repositoryLabel }: { sessionId: string; repository: string; repositoryLabel?: string }) {
  const [overview, setOverview] = useState<GitContributorsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    void api.gitContributors(sessionId, repository)
      .then((next) => { if (!cancelled) setOverview(next) })
      .catch((cause) => { if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [sessionId, repository])

  if (loading) return <GitContributorsSkeleton repositoryLabel={repositoryLabel}/>
  if (error) return <section role="alert" className={insightLayout}><EmptyState compact icon="alert" title="Não foi possível carregar as contribuições" description={error}/></section>
  if (!overview?.contributors.length) return <section className={insightLayout}><EmptyState compact icon="git" title="Ainda não existem contribuições no histórico."/></section>
  return <ContributionDashboard overview={overview} repositoryLabel={repositoryLabel}/>
}
