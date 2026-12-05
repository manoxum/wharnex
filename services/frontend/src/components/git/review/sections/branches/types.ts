import type { GitOverview } from '../../../../../types'
import type { GitReleasePublishResult } from '../../../release/GitReleasePanel'
export type BranchSectionProps = {
  sessionId: string; repository: string; allowCurrentSwitch: boolean; current?: string; detached: boolean; localBranches: GitOverview['branches']; remoteBranches: GitOverview['branches']; remotes: GitOverview['remotes']
  projectVersion: string; tags: GitOverview['tags']
  disabled: boolean; mergeRef: string; onMergeRefChange: (value: string) => void; onMerge: () => void
  remoteMergeTarget: string; remoteMergeSources: string[]; onRemoteMergeTargetChange: (value: string) => void; onRemoteMergeSourcesChange: (values: string[]) => void; onRemoteMerge: () => void
  onFetch: (remote: string) => void; onPull: (remote: string, branch: string) => void; onSwitch: (branch: string) => void
  onCreateBranch: (branch: string, startPoint: string) => void; onDeleteBranch: (branch: string) => void; onCopyBranch: (branch: string) => void; onCopyTag: (tag: string) => void
  onGenerateReleaseNotes: (branch: string) => Promise<string>; onCreateRelease: (input: { branch: string; tag_suffix: string; title: string; body: string }) => Promise<GitReleasePublishResult>
  onPush: (remote: string, branch: string, setUpstream: boolean) => void
}
