import { ResourceDetails } from '../../../presentation/workbench/resources/ResourceDetails'
import { SimplifiedResourceContext } from '../../../presentation/workbench/resources/resourceContext'
import { useContext, useEffect, useState } from 'react'
import type { Session } from '../../../../types'
import { api } from '../../../../lib/transport/http/api'
import { riskLabel } from '../../../../lib/execution/recovery/risk'
import { shortPlanId } from '../../../../lib/workspace/exports/activityFormat'
import { Icon } from '../../../presentation/chrome/Icon'
import { StatusPill } from '../../../presentation/chrome/StatusPill'
import { EmptyState } from '../../../presentation/workbench'
import { ToolMetrics } from '../../../presentation/tools'
import { MarkdownContent } from '../../../presentation/content/MarkdownContent'
import { TranslatableMarkdown } from '../../../presentation/content/TranslatableMarkdown'
import { ExecutionConsentAction } from '../../../execution/consent'
import { ExecutionApprovalPanel } from '../../../execution/controls/ExecutionApprovalPanel'
import { ExecutionPlanAdjustment } from '../ExecutionPlanAdjustment'
import { IntegrationQueue } from './PlanIntegration'
import { PlanPatchDiff } from './PlanPatchDiff'
import { manualPatchEntries, buildManualCommandBatch, interactiveScopeSummary, interactiveOperationLabel, interactiveOperationDetail } from './planPresentation'

export function PlanView({ session, readOnly = false, busy = false, canExecute = false, needsApproval = false, canRejectPending = false, onExecute, onApproveDebug, onAdjustExecutionPlan, onRejectExecutionPlan, onRejectPendingChanges, onControlExecutionPlan, onPrepareExecutionPlanReversal, conflictGuidance = '', onConflictGuidance, onResolveManually, onResolveWithGPT }: {
  session: Session
  readOnly?: boolean
  busy?: boolean
  canExecute?: boolean
  needsApproval?: boolean
  canRejectPending?: boolean
  onExecute?: (approved: boolean, sudoPassword?: string) => Promise<void>
  onApproveDebug?: () => Promise<void>
  onAdjustExecutionPlan?: () => void
  onRejectExecutionPlan?: () => Promise<void>
  onRejectPendingChanges?: () => Promise<void>
  onControlExecutionPlan?: (action: 'pause' | 'resume' | 'suspend') => Promise<void>
  onPrepareExecutionPlanReversal?: () => Promise<void>
  conflictGuidance?: string
  onConflictGuidance?: (value: string) => void
  onResolveManually?: () => void
  onResolveWithGPT?: () => void
}) {
  const simplified = useContext(SimplifiedResourceContext)
  const [manualNotice, setManualNotice] = useState('')
  const [manualBusy, setManualBusy] = useState(false)
  const [sudoPassword, setSudoPassword] = useState('')
  useEffect(() => { setManualNotice(''); setSudoPassword('') }, [session.plan?.plan_id])
	const integration = readOnly ? null : <IntegrationQueue session={session} conflictGuidance={conflictGuidance} onConflictGuidance={onConflictGuidance} onResolveManually={onResolveManually} onResolveWithGPT={onResolveWithGPT} />
	if (!session.plan) return <>{integration}<EmptyState title="Nenhum plano ou passo local pendente" description="Perguntas podem ser respondidas sem plano. Quando uma mudança ou investigação local exigir execução, o passo validado aparecerá aqui." /></>
  const plan = session.plan
  const workflow = session.last_turn?.kind === 'workflow'
  const operations = plan.operations || []
  const verification = plan.verification || []
  const dependencies = plan.dependencies || []
  const systemTools = plan.system_tools || []
  const patches = operations.filter((operation) => operation.type === 'apply_patch')
  const manualPatches = manualPatchEntries(plan.plan_id, patches)
  const hostTools = systemTools.filter((tool) => tool.target === 'host' && tool.action !== 'use')
  const approvalItems = session.policy?.approval_items || []
  const policyStatus = session.policy ? (session.policy.allowed ? (workflow ? 'Probe autorizada' : 'Policy OK') : 'Bloqueado') : 'Histórico'
  const pendingCount = session.pending_host_changes?.length || 0
  const planControl = session.plan_control?.plan_id === plan.plan_id ? session.plan_control.state : 'active'
  const hostApplied = Boolean(session.last_applied_changes?.some((change) => change.plan.plan_id === plan.plan_id))
  const canControlAutoApprovedPlan = !readOnly && session.automation_mode === 'auto_approve' && session.execution_mode === 'protected' && !workflow && plan.status === 'ready' && !hostApplied
  const canReverseAppliedPlan = !readOnly && session.execution_mode === 'protected' && hostApplied

  async function savePatchesToProject() {
    if (!manualPatches.length) return
    setManualBusy(true); setManualNotice('')
    try {
      const listed = await api.listFiles(session.id)
      if (!listed.files.some((entry) => entry.kind === 'directory' && entry.path.replace(/\/$/, '') === 'patches')) await api.createWorkspacePath(session.id, 'patches', 'directory')
      for (const patch of manualPatches) {
        let file
        try { file = await api.readFile(session.id, patch.path) }
        catch { await api.createWorkspacePath(session.id, patch.path, 'file'); file = await api.readFile(session.id, patch.path) }
        if (file.content !== patch.content) await api.writeFile(session.id, { path: patch.path, content: patch.content, sha256: file.sha256 })
      }
      setManualNotice(`${manualPatches.length} patch(es) guardado(s) em /patches.`)
    } catch (error) { setManualNotice(error instanceof Error ? error.message : String(error)) }
    finally { setManualBusy(false) }
  }

  async function copyManualCommands() {
    try { await navigator.clipboard.writeText(buildManualCommandBatch(manualPatches, operations, verification)); setManualNotice('Lote de comandos copiado para a área de transferência.') }
    catch (error) { setManualNotice(error instanceof Error ? error.message : 'Não foi possível copiar os comandos.') }
  }
  const policyTone = session.policy ? (session.policy.allowed ? 'success' : 'danger') : 'neutral'
	return <div data-plan-content className="@container grid min-w-0 content-start gap-4 p-3 text-whx-text">
	{integration}
    {!readOnly && <div className="plan-control-surface grid gap-3 overflow-hidden rounded-lg border border-whx-border-soft bg-whx-surface">
      <div className="grid gap-4 p-4">
        <div className="flex items-start gap-3 [&>div]:grid [&>div]:gap-2 [&_strong]:text-whx-body [&_strong]:font-semibold [&_span:last-child]:text-whx-label [&_span:last-child]:leading-relaxed [&_span:last-child]:text-whx-faint"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-whx-accent-soft text-whx-accent"><Icon name="plan" size={15}/></span><div><span className="text-whx-caption font-semibold uppercase tracking-wide text-whx-faint">Contrato de execução</span><strong>{canExecute ? 'Aguardando a sua decisão' : pendingCount ? 'Integração pendente de recuperação' : 'Plano registado'}</strong><span>{session.execution_mode === 'full' ? 'Full executa diretamente no host e dispensa gates marcados como bypassáveis; sudo continua a exigir autorização explícita e senha efémera.' : session.execution_mode === 'unprotected' ? 'Unprotected executa diretamente no host após confirmação; não existe sandbox nem uma etapa posterior de Apply.' : needsApproval ? 'Uma aprovação cobre a execução Protected e a integração automática no host; correções só voltam a pedir decisão quando introduzem novo impacto.' : pendingCount ? 'A aplicação ao host já foi autorizada pelo plano. Não existe uma segunda aprovação de Apply; apenas a recuperação do bloqueio pendente.' : 'Depois de uma execução Protected autorizada e verificada, a integração no host acontece sem uma segunda aprovação.'}</span></div></div>
        <div className="flex flex-wrap items-center gap-2 [&>button]:!min-h-8 [&>button]:!rounded-md [&>button]:!px-3 [&>button]:!py-1.5 [&>button]:!text-whx-label">

          {busy && session.plan.debug?.protocol === 'harness.interactive/v2' && <button type="button" className="danger-button" onClick={() => void api.cancelInteractive(session.id).then(() => setManualNotice('Cancelamento da ronda Interactive v2 solicitado.')).catch((error) => setManualNotice(error instanceof Error ? error.message : String(error)))}><Icon name="close" size={13}/> Parar ronda</button>}
          {canControlAutoApprovedPlan && planControl === 'active' && <button type="button" className="secondary-button" onClick={() => void onControlExecutionPlan?.('pause')}><Icon name="pause" size={13}/> Pausar</button>}
          {canControlAutoApprovedPlan && planControl !== 'active' && <button type="button" className="apply-button" onClick={() => void onControlExecutionPlan?.('resume')}><Icon name="play" size={13}/> Retomar</button>}
          {canControlAutoApprovedPlan && planControl !== 'suspended' && <button type="button" className="secondary-button" onClick={() => void onControlExecutionPlan?.('suspend')}><Icon name="close" size={13}/> Suspender</button>}
          {canExecute && <><button type="button" className="secondary-button" disabled={busy} onClick={() => void onRejectExecutionPlan?.()}><Icon name="trash" size={13}/> Rejeitar</button><ExecutionPlanAdjustment session={session} busy={busy} onAdjust={onAdjustExecutionPlan} /></>}
          <ExecutionConsentAction key={`${session.id}:${plan.plan_id}`} canExecute={canExecute} session={session} busy={busy} sudoPassword={sudoPassword} onClearPassword={() => setSudoPassword('')} onExecute={onExecute} onApproveDebug={onApproveDebug}/>
          {canRejectPending && <button type="button" className="secondary-button" disabled={busy} onClick={() => void onRejectPendingChanges?.()}><Icon name="trash" size={13}/> Rejeitar</button>}
          {canReverseAppliedPlan && <button type="button" className="secondary-button" disabled={busy} onClick={() => void onPrepareExecutionPlanReversal?.()}><Icon name="history" size={13}/> Reverter com GPT</button>}
        </div>
      </div>
      <ExecutionApprovalPanel items={approvalItems} mode={session.execution_mode} busy={busy} sudoPassword={sudoPassword} onSudoPassword={setSudoPassword} />
      {canControlAutoApprovedPlan && <div className="plan-manual-tools flex flex-wrap items-start justify-between gap-3 border-t border-whx-border-soft bg-whx-side p-3"><div className="flex min-w-0 flex-1 items-start gap-2 [&>div]:grid [&>div]:gap-1 [&_strong]:text-whx-label [&_small]:text-whx-caption [&_small]:leading-relaxed [&_small]:text-whx-faint"><span className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-muted text-whx-faint"><Icon name="shield" size={13}/></span><div><span className="text-whx-caption font-semibold uppercase tracking-wide text-whx-faint">Auto + Aprovar</span><strong>{planControl === 'active' ? 'Plano ativo antes do Apply' : planControl === 'paused' ? 'Plano pausado antes do Apply' : 'Plano suspenso antes do Apply'}</strong><small>O plano permanece legível e a integração no host respeita este controlo mesmo se a sandbox já estiver a executar.</small></div></div></div>}
      {manualPatches.length > 0 && <div className="plan-manual-tools flex flex-wrap items-start justify-between gap-3 border-t border-whx-border-soft bg-whx-side p-3"><div className="flex min-w-0 flex-1 items-start gap-2 [&>div]:grid [&>div]:gap-1 [&_strong]:text-whx-label [&_small]:text-whx-caption [&_small]:leading-relaxed [&_small]:text-whx-faint"><span className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-muted text-whx-faint"><Icon name="download" size={13}/></span><div><span className="text-whx-caption font-semibold uppercase tracking-wide text-whx-faint">Fallback manual</span><strong>Aplicação alternativa dos patches</strong><small>Guarde uma cópia em /patches ou copie um lote com quoting seguro para executar manualmente na raiz do projeto.</small></div></div><div className="flex flex-wrap gap-2 [&>button]:!min-h-8 [&>button]:!text-whx-label"><button type="button" className="secondary-button" disabled={manualBusy} onClick={() => void savePatchesToProject()}><Icon name="download" size={13}/> Descarregar patches</button><button type="button" className="secondary-button" disabled={manualBusy} onClick={() => void copyManualCommands()}><Icon name="copy" size={13}/> Copiar lote de comandos</button></div></div>}
    </div>}
    {!readOnly && manualNotice && <p className="!m-0 rounded-md border border-whx-border-soft bg-whx-side px-3 py-2 !text-whx-label !text-whx-soft" role="status">{manualNotice}</p>}
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 border-b border-whx-border-soft pb-4">
      <div className="grid min-w-0 flex-1 gap-2 [&>h3]:!m-0 [&>h3]:!text-whx-heading [&>h3]:!font-semibold [&>h3]:!leading-snug [&>h3]:!text-whx-text">
        <span className="text-whx-caption font-semibold uppercase tracking-wide text-whx-faint">{plan.debug ? `Debug ${plan.debug.target} · ${session.workflow_round || 0}/6` : workflow ? `Workflow local ${session.workflow_round || 0}/6 · sandbox` : plan.protocol}</span>
        <h3>{plan.summary}</h3>
        <div className="flex flex-wrap items-center gap-3 font-mono text-whx-caption text-whx-faint"><code title={plan.plan_id}>{shortPlanId(plan.plan_id)}</code><span>{operations.length} {operations.length === 1 ? 'operação' : 'operações'}</span><span>{verification.length} {verification.length === 1 ? 'verificação' : 'verificações'}</span></div>
      </div>
      <StatusPill tone={policyTone}>{policyStatus}</StatusPill>
    </div>
    {plan.debug && <div className="flex items-start gap-3 rounded-lg border border-whx-border-soft bg-whx-side p-3 text-whx-label [&>svg]:shrink-0 [&>div]:grid [&>div]:gap-1 [&_span]:leading-relaxed [&_span]:text-whx-faint"><Icon name="terminal" size={17}/><div><strong>{plan.debug.protocol === 'harness.interactive/v2' ? `Interactive v2 · ${plan.debug.target} · ${plan.debug.access || 'observe'}` : plan.debug.target === 'host' && plan.debug.access === 'modify' ? 'Ação de debug no host' : `Probe de debug · ${plan.debug.target}`}</strong><span>{plan.debug.rationale}</span>{plan.debug.protocol === 'harness.interactive/v2' ? <><span>Capacidades: {(plan.debug.capabilities || []).join(', ') || 'nenhuma'}.</span><span>Escopo: {interactiveScopeSummary(plan.debug.scope)}</span><span>{plan.debug.access === 'modify' ? 'A autorização é one-shot e vinculada ao plano/digest; qualquer novo impacto exige nova decisão.' : 'A autorização fica limitada ao Main Request, target, capacidades e escopo apresentados.'}</span></> : <span>{plan.debug.target === 'host' && plan.debug.access === 'modify' ? 'Pode alterar o host somente após aprovação deste plano; patches continuam proibidos e rede/ferramentas seguem a Policy.' : 'Somente observação validada; sem patches, rede ou alterações no host.'}</span>}</div></div>}
    {session.policy?.reasons?.length ? <div className="flex items-start gap-3 rounded-lg border border-whx-border-soft bg-whx-side p-3 text-whx-label [&>svg]:shrink-0 [&>div]:grid [&>div]:gap-1 [&_span]:leading-relaxed [&_span]:text-whx-faint"><Icon name="shield" size={17}/><div><strong>Policy decision</strong>{session.policy.reasons.map((r) => <span key={r}>{r}</span>)}</div></div> : null}
    <ToolMetrics className={simplified ? "!gap-2 !border-0 !bg-transparent !p-0 [&>div]:!min-w-0 [&>div]:!p-2 [&_dd]:!text-whx-body [&_dt]:!text-whx-caption" : undefined} label="Impacto do plano" items={[
      { label: 'Operações', value: operations.length, icon: 'list' },
      { label: 'Verificações', value: verification.length, icon: 'check' },
      { label: 'Ficheiros previstos', value: plan.impact_files?.length || patches.length, icon: 'file' },
      { label: 'Dependências', value: dependencies.length, icon: 'package' },
      { label: 'Ferramentas SO', value: systemTools.length, icon: 'server' },
      { label: 'Risco', value: riskLabel(session.policy?.risk || plan.risk), icon: 'shield' },
    ]}/>
    {plan.approved_chat_plan && <section className="min-w-0 rounded-lg border border-whx-border-soft bg-whx-surface p-4"><div className="mb-3 flex items-start gap-3 [&>span]:grid [&>span]:size-7 [&>span]:shrink-0 [&>span]:place-items-center [&>span]:rounded-md [&>span]:bg-whx-muted [&>span]:font-mono [&>span]:text-whx-caption [&>span]:text-whx-faint [&>div]:grid [&>div]:gap-1 [&_strong]:text-whx-body [&_small]:text-whx-caption [&_small]:text-whx-faint"><span>00</span><div><strong>Plano do Chat aprovado</strong><small>Vínculo verificado · {plan.approved_chat_plan.sha256.slice(0, 12)}…</small></div></div><MarkdownContent markdown={plan.approved_chat_plan.document}/></section>}
    <section className="min-w-0 rounded-lg border border-whx-border-soft bg-whx-surface p-4"><div className="mb-3 flex items-start gap-3 [&>span]:grid [&>span]:size-7 [&>span]:shrink-0 [&>span]:place-items-center [&>span]:rounded-md [&>span]:bg-whx-muted [&>span]:font-mono [&>span]:text-whx-caption [&>span]:text-whx-faint [&>div]:grid [&>div]:gap-1 [&_strong]:text-whx-body [&_small]:text-whx-caption [&_small]:text-whx-faint"><span>01</span><div><strong>Plano de execução</strong><small>Contrato completo do que será executado e aplicado</small></div></div><MarkdownContent markdown={plan.document || '_Plano legado: o documento detalhado não fazia parte deste protocolo. Consulte o resumo e as operações abaixo._'}/></section>
    {(!simplified || dependencies.length > 0 || systemTools.length > 0) && <ResourceDetails key={plan.plan_id} title="Dependencies and system tools" detail={`${dependencies.length} · ${systemTools.length}`} initiallyOpen={hostTools.length > 0}><section className="grid min-w-0 gap-3 @min-[700px]:grid-cols-2">
      <div className="min-w-0 rounded-lg border border-whx-border-soft bg-whx-surface p-4"><div className="mb-3 flex items-start gap-3 [&>span]:grid [&>span]:size-7 [&>span]:shrink-0 [&>span]:place-items-center [&>span]:rounded-md [&>span]:bg-whx-muted [&>span]:font-mono [&>span]:text-whx-caption [&>span]:text-whx-faint [&>div]:grid [&>div]:gap-1 [&_strong]:text-whx-body [&_small]:text-whx-caption [&_small]:text-whx-faint"><span>02</span><div><strong>Dependências do projeto</strong><small>{dependencies.length ? `${dependencies.length} alteração(ões) declarada(s)` : 'Nenhuma alteração declarada'}</small></div></div>{dependencies.length ? <div className="grid divide-y divide-whx-border-soft">{dependencies.map((dependency, index) => <div className="flex min-w-0 items-start gap-3 py-3 [&>div]:min-w-0 [&>div]:flex-1 [&_strong]:text-whx-label [&_small]:block [&_small]:text-whx-caption [&_small]:text-whx-faint [&_p]:!mb-0 [&_p]:!mt-1 [&_p]:!text-whx-label [&_p]:!leading-relaxed [&_p]:!text-whx-faint" key={`${dependency.scope}-${dependency.manager}-${dependency.name}-${index}`}><span className={`requirement-action action-${dependency.action}`}>{dependency.action}</span><div><strong>{dependency.name}{dependency.version ? ` · ${dependency.version}` : ''}</strong><small>{dependency.scope} · {dependency.manager}</small><p>{dependency.reason}</p></div></div>)}</div> : <p className="!m-0 !text-whx-label !leading-relaxed !text-whx-faint">O plano não instala nem atualiza dependências do projeto.</p>}</div>
      <div className={`min-w-0 rounded-lg border bg-whx-surface p-4 ${hostTools.length ? 'border-whx-warning/40' : 'border-whx-border-soft'}`}><div className="mb-3 flex items-start gap-3 [&>span]:grid [&>span]:size-7 [&>span]:shrink-0 [&>span]:place-items-center [&>span]:rounded-md [&>span]:bg-whx-muted [&>span]:font-mono [&>span]:text-whx-caption [&>span]:text-whx-faint [&>div]:grid [&>div]:gap-1 [&_strong]:text-whx-body [&_small]:text-whx-caption [&_small]:text-whx-faint"><span>03</span><div><strong>Ferramentas do sistema</strong><small>{hostTools.length ? 'Existe impacto no host' : `${systemTools.length} requisito(s) declarado(s)`}</small></div></div>{systemTools.length ? <div className="grid divide-y divide-whx-border-soft">{systemTools.map((tool, index) => <div className="flex min-w-0 items-start gap-3 py-3 [&>div]:min-w-0 [&>div]:flex-1 [&_strong]:text-whx-label [&_small]:block [&_small]:text-whx-caption [&_small]:text-whx-faint [&_p]:!mb-0 [&_p]:!mt-1 [&_p]:!text-whx-label [&_p]:!leading-relaxed [&_p]:!text-whx-faint" key={`${tool.target}-${tool.name}-${index}`}><span className={`requirement-target target-${tool.target}`}>{tool.target}</span><div><strong>{tool.name} · {tool.action}{tool.lifetime ? ` · ${tool.lifetime === 'temporary' ? 'temporária' : 'persistente'}` : ''}</strong><p>{tool.reason}</p></div></div>)}</div> : <p className="!m-0 !text-whx-label !leading-relaxed !text-whx-faint">Nenhuma ferramenta de SO será instalada ou configurada.</p>}</div>
    </section></ResourceDetails>}
    {session.last_bundle && <details className="bundle-readme"><summary>Resultado: {session.last_bundle.filename} · {session.last_bundle.patches?.length || 0} patch(es) · {session.last_bundle.files?.length || 0} ficheiro(s)</summary><div className="bundle-readme-body"><TranslatableMarkdown sessionId={session.id} markdown={session.last_bundle.readme} /></div></details>}
    <div className="flex items-center gap-3 border-b border-whx-border-soft pb-3 [&>span]:font-mono [&>span]:text-whx-faint [&>div]:grid [&_strong]:text-whx-body [&_small]:text-whx-caption [&_small]:text-whx-faint">{!simplified && <span>04</span>}<div><strong>Alterações previstas</strong><small>Diffs exatos incluídos no bundle</small></div></div>
    <div className="grid divide-y divide-whx-border-soft overflow-hidden rounded-lg border border-whx-border-soft bg-whx-surface">
      {operations.map((op, index) => <div className="flex min-w-0 items-start gap-3 p-4" key={`${op.type}-${index}`}><div className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-muted font-mono text-whx-caption text-whx-soft">{String(index + 1).padStart(2, '0')}</div><div className="grid min-w-0 flex-1 gap-1.5 [&>strong]:break-words [&>strong]:font-mono [&>strong]:text-whx-label [&>strong]:font-medium [&>span]:text-whx-caption [&>span]:text-whx-faint"><strong>{interactiveOperationLabel(op)}</strong><span>{interactiveOperationDetail(op)}</span>{op.type === 'shell' && op.shell?.script && <pre className="!m-0 overflow-auto rounded-md border border-whx-border-soft bg-whx-bg p-3 font-mono text-whx-label text-whx-soft"><code>{op.shell.script}</code></pre>}{op.type === 'sql' && op.sql?.statement && <pre className="!m-0 overflow-auto rounded-md border border-whx-border-soft bg-whx-bg p-3 font-mono text-whx-label text-whx-soft"><code>{op.sql.statement}</code></pre>}{op.type === 'apply_patch' && <PlanPatchDiff sessionId={session.id} patch={op.patch || ''}/>}</div></div>)}
      {verification.map((command, index) => <div className="flex min-w-0 items-start gap-3 border-t border-whx-border-soft bg-whx-success/5 p-4" key={`v-${index}`}><div className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-muted font-mono text-whx-caption text-whx-soft"><Icon name="check" size={15}/></div><div className="grid min-w-0 flex-1 gap-1.5 [&>strong]:break-words [&>strong]:font-mono [&>strong]:text-whx-label [&>strong]:font-medium [&>span]:text-whx-caption [&>span]:text-whx-faint"><strong>{(command.argv || []).join(' ')}</strong><span>Verification · {command.cwd || '.'}</span></div></div>)}
    </div>
  </div>
}
