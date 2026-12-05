import type { UITestCase } from '../../../../types'
import { ToolMetrics } from '../../../presentation/tools'

export function UITestOverview({ tests }: { tests: UITestCase[] }) {
  const count = (...statuses: string[]) => tests.filter((test) => statuses.includes(test.status)).length
  return <ToolMetrics label="Resumo dos testes" items={[
    { label: 'Aprovados', value: count('passed'), tone: 'success', icon: 'check' },
    { label: 'Falhas', value: count('failed', 'blocked'), tone: 'danger', icon: 'alert' },
    { label: 'Em execução', value: count('running'), tone: 'running', icon: 'play' },
    { label: 'Na fila / espera', value: count('queued', 'waiting'), tone: 'warning', icon: 'clock' },
  ]}/>
}
