import { request } from '../../../../../lib/transport/http/apiRequest'
export type GitAccount = { host: string; login: string; active: boolean; state: string }
export type GitRepository = { name: string; description: string; url: string; private: boolean; updated: string }
export type FolderListing = { path: string; parent: string; home: string; entries: { name: string; path: string }[]; truncated: boolean }
export const projectLaunch = {
  folders: (path: string) => request<FolderListing>(`/api/projects/folders?path=${encodeURIComponent(path)}`),
  accounts: () => request<{ available: boolean; accounts: GitAccount[] }>('/api/projects/git-accounts'),
  repositories: (account: GitAccount, page: number) => request<{ items: GitRepository[]; has_more: boolean }>(`/api/projects/git-repositories?host=${encodeURIComponent(account.host)}&login=${encodeURIComponent(account.login)}&page=${page}`),
  clone: (source: string, parent: string, directory: string, account: GitAccount) => request<{ project_path: string }>('/api/projects/clone', { method: 'POST', body: JSON.stringify({ repository_url: source, parent_path: parent, directory, account }) }),
}
