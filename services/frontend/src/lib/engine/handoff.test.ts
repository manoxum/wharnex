import { describe, expect, it } from 'vitest'
import { buildHandoff } from './handoff'
import { cliLaunchCommand } from './cliEngines'
import type { ChatItem } from '../../types'

const item = (role: ChatItem['role'], text: string, extra: Partial<ChatItem> = {}): ChatItem => ({ id: text, role, text, ...extra })

describe('context handoff', () => {
  it('summarises the recorded conversation and names both engines', () => {
    const text = buildHandoff({ from: 'whx', to: 'claude', project: 'wharnex', items: [item('user', 'Corrige o login'), item('harness', 'Vou rever o fluxo.'), item('harness', 'aviso', { presentation: 'notice' })] })
    expect(text).toContain('do engine whx para Claude Code (projeto wharnex)')
    expect(text).toContain('Utilizador: Corrige o login')
    expect(text).toContain('Assistente: Vou rever o fluxo.')
    expect(text).not.toContain('aviso')
    expect(text).toContain('Não execute nada')
  })
  it('keeps the most recent messages within the size bound and says what was omitted', () => {
    const items = Array.from({ length: 40 }, (_, index) => item('user', `${index}:${'x'.repeat(1400)}`))
    const text = buildHandoff({ from: 'codex', to: 'whx', items })
    expect(text.length).toBeLessThan(14_000)
    expect(text).toContain('39:')
    expect(text).not.toContain('Utilizador: 0:')
    expect(text).toMatch(/mensagem\(ns\) mais antiga\(s\) omitida/)
  })
  it('handles an empty chat', () => expect(buildHandoff({ from: 'manual', to: 'codex', items: [] })).toContain('Ainda não há conversa'))
})

describe('handoff as the first CLI prompt', () => {
  it('passes the prompt as a safely decoded argument, never as raw shell text', () => {
    const prompt = "it's \"quoted\" $(rm -rf /)\nline2"
    const command = cliLaunchCommand('codex', 'ask', 'default', { initialPrompt: prompt })
    expect(command).not.toContain('rm -rf')
    expect(command).toContain(`"$(printf %s '${Buffer.from(prompt).toString('base64')}' | base64 -d)"`)
  })
  it('is ignored when resuming an existing session', () => {
    expect(cliLaunchCommand('claude', 'ask', 'default', { resume: true, initialPrompt: 'x' })).not.toContain('base64')
  })
})
