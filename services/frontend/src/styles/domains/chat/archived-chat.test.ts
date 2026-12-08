import { describe, expect, it } from 'vitest'
import drawer from '../../../components/chat/panel/ChatManagementDrawer.tsx?raw'
import preview from '../../../components/chat/panel/management/ChatArchivePreview.tsx?raw'
import { css } from '../../cascade/styleRules'

describe('chat management presentation', () => {
  it('keeps sparse conversations at the top with independent reading and lifecycle actions', () => {
    expect(drawer).toContain('grid content-start gap-1.5 p-2')
    expect(drawer).toContain('border-whx-border-soft bg-whx-surface')
    expect(drawer).toContain('min-h-0 flex-1 overflow-y-auto')
    expect(drawer).toContain('onClick={() => setPreview(chat.id)}')
    expect(drawer).toContain('onDeleteArchived(chat.id)')
    expect(drawer).toContain('<EmptyState')
    expect(preview).toContain('max-w-[70ch]')
    expect(preview).toContain('disabled={busy || !onRestore}')
    expect(css).not.toContain('.agent-archive-item {')
  })
})
