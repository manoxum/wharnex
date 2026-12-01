import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const frontendRoot = process.cwd()
const app = fs.readFileSync(path.join(frontendRoot, 'src', 'app', 'workspace', 'App.tsx'), 'utf8') + '\n' + fs.readFileSync(path.join(frontendRoot, 'src', 'app', 'settings', 'chatSessionActions.ts'), 'utf8')
// The composer controls live in their own modules (and their copy in the localization catalog) rather than in ChatPanel itself.
const sourceTree = (directory: string): string => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const target = path.join(directory, entry.name)
  if (entry.isDirectory()) return [sourceTree(target)]
  return /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [fs.readFileSync(target, 'utf8')] : []
}).join('\n')
const panel = [fs.readFileSync(path.join(frontendRoot, 'src', 'components', 'chat', 'panel', 'ChatPanel.tsx'), 'utf8'), sourceTree(path.join(frontendRoot, 'src', 'components', 'chat', 'composer')), fs.readFileSync(path.join(frontendRoot, 'src', 'lib', 'workspace', 'localization', 'catalogs', 'chatControls.ts'), 'utf8')].join('\n')

describe('per-chat reasoning effort', () => {
  it('offers only the effort choices observed in the ChatGPT composer', () => {
    expect(panel).toContain('label={uiText("Esforço de raciocínio")}')
    for (const option of ['Instantâneo', 'Médio', 'Elevado']) expect(panel).toContain(option)
    expect(panel).not.toContain('<option value="light">')
  })

  it('persists one session without synchronizing peer chats', () => {
    const implementation = app.slice(app.indexOf('async function changeReasoningEffort'), app.indexOf('// Chat transport is genuinely per-chat'))
    expect(implementation).toContain('api.setReasoningEffort(session.id, next)')
    expect(implementation).not.toContain('Promise.allSettled')
  })

  it('carries the selected effort into initial, continuation, and comment transport', () => {
    expect(app.match(/reasoningEffort:/g)?.length).toBeGreaterThanOrEqual(3)
    expect(app).toContain("response.session.reasoning_effort || 'high'")
    expect(app).toContain("promptSession.reasoning_effort || 'high'")
    expect(app).toContain("session.reasoning_effort || 'high'")
  })
})
