import type { CliUsage } from '../usage'

export function usageFreshness(usage: CliUsage) {
  const at = usage.limitsObservedAt || usage.observedAt
  const time = at ? new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''
  if (usage.limitsSource === 'recorded') return `Último registo local${time ? ` às ${time}` : ''}; a leitura atual da conta não está disponível.`
  return time ? `Atualizado às ${time}` : ''
}
