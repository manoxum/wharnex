import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readStyleSource } from './readStyleSource'

export const css = readStyleSource('styles/legacy/styles.css')
// The whole cascade in its real order (styles/index.css): the later stages and domain sheets hold rules the legacy chapters do not.
export const cascadeCss = readStyleSource('styles/index.css')
export const operationalCss = readStyleSource('styles/domains/workspace/chrome/operational-panels.css')
// The terminal component and the theme palettes it draws from now live in separate modules.
export const terminalSource = ['src/components/terminal/workspace/InteractiveTerminal.tsx', 'src/components/terminal/runtime/interactiveTerminalSupport.ts'].map((file) => readFileSync(resolve(process.cwd(), file), 'utf8')).join('\n')

function ruleExpression(selector: string, flags: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^|})\\s*${escaped}\\s*\\{([^}]*)\\}`, flags)
}

export function lastRule(selector: string) {
  return lastRuleIn(css, selector)
}

export function firstRule(selector: string) {
  return css.match(ruleExpression(selector, 'm'))?.[1] || ''
}

export function lastRuleIn(source: string, selector: string) {
  return [...source.matchAll(ruleExpression(selector, 'gm'))].at(-1)?.[1] || ''
}

/** Last / first matching rule across the whole cascade (domain sheets included), for rules the legacy chapters do not hold. */
export const lastCascadeRule = (selector: string) => lastRuleIn(cascadeCss, selector)
export const firstCascadeRule = (selector: string) => cascadeCss.match(ruleExpression(selector, 'm'))?.[1] || ''
