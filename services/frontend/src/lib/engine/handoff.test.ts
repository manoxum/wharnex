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
    expect(text).toMatch(/entrada\(s\) mais antiga\(s\) omitida/)
  })
  it('handles an empty chat', () => expect(buildHandoff({ from: 'manual', to: 'codex', items: [] })).toContain('Ainda não há conversa'))
})

describe('handoff from a CLI session', () => {
  const session = [
    { role: 'user' as const, text: 'Corrige o login' },
    { role: 'assistant' as const, text: 'Vou ler o handler.' },
    { role: 'tool_call' as const, text: 'Read {"file_path":"/p/login.go"}', tool: 'Read', files: ['/p/login.go'] },
    { role: 'tool_result' as const, text: 'package login' },
    { role: 'tool_call' as const, text: 'Bash {"command":"go test ./..."}', tool: 'Bash' },
    { role: 'tool_result' as const, text: 'FAIL login_test.go' },
    { role: 'assistant' as const, text: 'O teste falha por causa do token expirado.' },
    { role: 'user' as const, text: 'Tenta renovar o token' },
  ]
  it('opens with a summary of the problem and carries the CLI replies and tool output', () => {
    const text = buildHandoff({ from: 'claude', to: 'codex', items: [], transcript: session })
    expect(text).toContain('## Resumo do problema')
    expect(text).toContain('Objetivo inicial: Corrige o login')
    expect(text).toContain('Pedido mais recente: Tenta renovar o token')
    expect(text).toContain('Último estado (última resposta do assistente): O teste falha por causa do token expirado.')
    expect(text).toContain('Ficheiros lidos ou alterados: /p/login.go')
    expect(text).toContain('Comandos executados: 1')
    expect(text).toContain('## Sessão do Claude Code')
    expect(text).toContain('Saída: FAIL login_test.go')
    expect(text).toContain('Assistente: Vou ler o handler.')
  })
  it('does not repeat a prompt Wharnex already recorded when it was sent from the composer', () => {
    const text = buildHandoff({ from: 'claude', to: 'whx', items: [item('user', 'Corrige o login')], transcript: session })
    expect(text.match(/Utilizador: Corrige o login/g)).toHaveLength(1)
  })
  it('bounds the CLI session and says what was left out', () => {
    const long = Array.from({ length: 60 }, (_, index) => ({ role: 'assistant' as const, text: `${index}:${'y'.repeat(900)}` }))
    const text = buildHandoff({ from: 'codex', to: 'claude', items: [], transcript: long, transcriptLimit: 8_000 })
    expect(text).toContain('59:')
    expect(text).not.toContain('Assistente: 0:')
    expect(text).toMatch(/entrada\(s\) mais antiga\(s\) omitida/)
  })
})

describe('handoff with subagents', () => {
  it('carries each subagent task, files and conclusion, and counts its files', () => {
    const text = buildHandoff({ from: 'claude', to: 'codex', items: [item('user', 'Migra os filtros')], subagents: [
      { id: 'a1', description: 'Migrate filters', task: 'Migra os filtros das listas', result: 'Filtros migrados em 4 páginas.', files: ['/p/users.tsx'], tool_calls: 12, finished: true },
      { id: 'a2', task: 'Corre os testes', result: '', tool_calls: 1, finished: false },
    ] })
    expect(text).toContain('## Subagentes do Claude Code')
    expect(text).toContain('Subagente Migrate filters — 12 chamada(s) de ferramenta')
    expect(text).toContain('Conclusão: Filtros migrados em 4 páginas.')
    expect(text).toContain('Subagente a2 (não terminou)')
    expect(text).toContain('Ficheiros lidos ou alterados: /p/users.tsx')
  })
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
