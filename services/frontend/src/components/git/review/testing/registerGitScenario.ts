import { beforeEach, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { overview } from './fixtures'

export function registerGitScenario() {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.gitOverview).mockResolvedValue(overview())
    vi.mocked(api.gitHead).mockResolvedValue({ current_branch: 'main', detached: false, commit_sha: 'a1' })
    vi.mocked(api.gitUnpushed).mockResolvedValue({ branch: 'main', upstream: 'origin/main', remote: 'origin', remote_branch: 'main', has_upstream: true, commits: [] })
    vi.mocked(api.gitPreview).mockImplementation(async (_id, input) => ({ operation: input.operation, repository: input.repository || '', from_label: 'Antes', to_label: 'Depois', diff: '' }))
    vi.mocked(api.gitHistoryPage).mockResolvedValue({ commits: overview().commits, next_offset: overview().commits.length, has_more: false })
    vi.mocked(api.gitContributors).mockResolvedValue({
      total_commits: 5, truncated: false,
      weeks: [
        { started_at: '2026-08-31T00:00:00Z', commits: 2, additions: 18, deletions: 3 },
        { started_at: '2026-09-07T00:00:00Z', commits: 3, additions: 27, deletions: 5 },
      ],
      days: [
        { started_at: '2026-08-31T00:00:00Z', commits: 1, additions: 8, deletions: 1 },
        { started_at: '2026-09-01T00:00:00Z', commits: 1, additions: 10, deletions: 2 },
        { started_at: '2026-09-07T00:00:00Z', commits: 1, additions: 7, deletions: 1 },
        { started_at: '2026-09-08T00:00:00Z', commits: 1, additions: 9, deletions: 2 },
        { started_at: '2026-09-10T00:00:00Z', commits: 1, additions: 11, deletions: 2 },
      ],
      contributors: [
        { name: 'Ana Costa', email: 'ana@example.test', commits: 3, additions: 32, deletions: 6, first_commit_at: '2026-08-31T10:00:00Z', last_commit_at: '2026-09-10T10:00:00Z', weekly_commits: [1, 2] },
        { name: 'Bruno Lima', email: 'bruno@example.test', commits: 2, additions: 13, deletions: 2, first_commit_at: '2026-09-01T10:00:00Z', last_commit_at: '2026-09-08T10:00:00Z', weekly_commits: [1, 1] },
      ],
    })
    vi.mocked(api.gitMergeCandidates).mockImplementation(async (_id, target) => overview().branches.filter((branch) => branch.name !== target).map((branch) => ({ ...branch, unmerged_commits: 1 })))
  })
}
