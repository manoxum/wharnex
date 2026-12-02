import { parseDirectives, type AttachRules, type ComposerDirective } from '../../chat/composer/composerDirectives'

/**
 * The composer directives (`@file`, `@ref`, `@attach`, `@see`, …) are Wharnex notation the CLIs do not understand.
 * Before the prompt reaches a CLI stdin each marker is rewritten, in place, into what the CLI does understand:
 * the native `@path` file mention (Claude Code and Codex both read it) or plain prose. Position is preserved.
 */
export type CliDirectiveContext = {
  projectPath: string
  /** Other projects Wharnex knows, by directory name, for `@ref`. */
  projects?: Array<{ name: string; projectPath: string }>
  /** Direct attachments staged for the current CLI prompt, by the names shown in `upload|…`. */
  uploads?: Array<{ name: string; path: string; native?: boolean; nativeReference?: string }>
  /** Project TODOs by id, for `@todo`: the CLI cannot look one up, so its text travels in the prompt. */
  todos?: Array<{ id: string; body: string }>
}

const join = (base: string, path: string) => `${base.replace(/\/+$/, '')}${path ? `/${path}` : ''}`
// A path with whitespace cannot ride a bare `@` mention, so it is quoted and introduced as prose.
const mention = (path: string) => /\s/.test(path) ? `"${path}"` : `@${path}`

function ruleNote(rules?: AttachRules): string {
  if (!rules) return ''
  const parts = [
    ...rules.exclude.map((pattern) => `ignorar ${pattern}`),
    ...rules.include.map((pattern) => `incluir ${pattern}`),
    ...rules.includeOverrides.map((pattern) => `incluir mesmo se ignorado ${pattern}`),
  ]
  if (!rules.autoExclude) parts.unshift('não ignorar nada automaticamente')
  return parts.length ? ` (${parts.join('; ')})` : ''
}

function rewrite(directive: ComposerDirective, context: CliDirectiveContext): string {
  switch (directive.kind) {
    case 'file': return mention(directive.value)
    case 'attach': return `${mention(directive.path)}${ruleNote(directive.rules)}`
    case 'ref': {
      const project = context.projects?.find((item) => item.name.toLowerCase() === directive.project.toLowerCase())
      if (!project?.projectPath) return `o projeto "${directive.project}"${directive.path ? `, ficheiro ${directive.path}` : ''}`
      return `${mention(join(project.projectPath, directive.path))}${ruleNote(directive.rules)}`
    }
    case 'see': {
      if (directive.project !== 'upload') return `(dar atenção especial a ${directive.value})`
      const matches = context.uploads?.filter((upload) => upload.name.toLowerCase() === directive.path.toLowerCase()) || []
      if (matches.length && matches.every((upload) => upload.native)) return `(dar atenção especial ao anexo ${JSON.stringify(directive.path)}${matches.some((upload) => upload.nativeReference) ? `, identificado como ${matches.map((upload) => upload.nativeReference || upload.name).join(', ')}` : ''})`
      if (matches.length === 1) return `(dar atenção especial ao anexo ${JSON.stringify(directive.path)} no caminho ${mention(matches[0].path)})`
      if (matches.length > 1) return `(dar atenção especial aos anexos ${matches.map((upload) => mention(upload.path)).join(', ')})`
      return `(dar atenção especial a ${directive.value})`
    }
    case 'todo': {
      const todo = context.todos?.find((item) => item.id === directive.value)
      return todo ? `[TODO ${todo.id}: ${todo.body.trim()}]` : `[TODO ${directive.value}]`
    }
    default: return directive.value
  }
}

export function cliDirectiveText(text: string, context: CliDirectiveContext): string {
  let out = ''
  let cursor = 0
  for (const directive of parseDirectives(text)) {
    out += text.slice(cursor, directive.start) + rewrite(directive, context)
    cursor = directive.end
  }
  return out + text.slice(cursor)
}
