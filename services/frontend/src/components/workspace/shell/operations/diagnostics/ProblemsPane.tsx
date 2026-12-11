import type { ComponentProps } from 'react'
import { ExecutionErrorsDrawer } from '../../../../execution/history/ExecutionErrorsDrawer'
import { translate as uiText } from '../../../../../lib/workspace/localization'
import { CodeProblems } from './CodeProblems'
import type { CodeProblem } from './useCodeProblems'

type Props = Omit<ComponentProps<typeof ExecutionErrorsDrawer>, 'embedded'> & { codeProblems: CodeProblem[]; executionCount: number | null }

export function ProblemsPane({ codeProblems, executionCount, ...execution }: Props) {
  return <div className="flex min-h-0 flex-1 flex-col overflow-auto">
    <section aria-label={uiText('Diagnósticos de código')} className="flex min-h-28 flex-1 flex-col"><CodeProblems problems={codeProblems}/></section>
    <details open={executionCount !== null && executionCount > 0} className="shrink-0 border-t border-whx-border-soft">
      <summary className="cursor-pointer px-3 py-2 text-whx-label text-whx-soft">{uiText('Erros de execução')}</summary>
      <div className="flex h-64 min-h-0 flex-col"><ExecutionErrorsDrawer {...execution} embedded/></div>
    </details>
  </div>
}
