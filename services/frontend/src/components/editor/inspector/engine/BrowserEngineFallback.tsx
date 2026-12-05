import type { AppConfig, Session } from '../../../../types'
import { api } from '../../../../lib/transport/http/api'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button } from '../../../presentation/workbench'

export function BrowserEngineFallback({ config, session, manualPrompt, manualJSON, setManualJSON, busy, copy, onManualPlan }: {
  config?: AppConfig; session: Session; manualPrompt: string; manualJSON: string
  setManualJSON: (value: string) => void; busy: boolean; copy: (text: string) => Promise<void>
  onManualPlan: (json: string) => Promise<void>
}) {
  const automatic = config?.planner === 'openai' && config.api_configured
  const link = 'inline-flex min-h-9 items-center gap-2 rounded-lg border border-whx-border bg-whx-surface px-3 py-2 text-whx-label font-medium text-whx-soft no-underline hover:bg-whx-hover focus-visible:outline-whx-focus'
  return <div className="mx-auto grid min-h-full w-full bg-whx-bg max-w-[1200px] content-start gap-6 p-6 text-whx-body text-whx-text max-[900px]:gap-4 max-[900px]:p-4" data-browser-engine-fallback>
    <aside className="grid justify-items-center gap-4 rounded-lg border border-whx-border bg-whx-surface px-6 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-whx-accent-soft text-whx-accent"><Icon name="conversation" size={24}/></span>
      <strong className="text-whx-title font-semibold">Embedded ChatGPT</strong>
      <p className="m-0 max-w-sm text-whx-label leading-relaxed text-whx-faint">Open Wharnex Desktop to use ChatGPT inside this panel. You can also open ChatGPT in a separate tab.</p>
    </aside>
    {automatic && <p role="status" className="!m-0 rounded-lg border border-whx-border bg-whx-primary-soft p-4 !text-whx-label !text-whx-soft"><strong>Planner automático ativo</strong> · Os pedidos do Agent continuam a ser processados pela Responses API mesmo no navegador.</p>}
    <div className="flex flex-wrap gap-3"><a className={link} href={api.bundleURL(session.id)}><Icon name="download" size={16}/>Contexto ZIP</a><a className={link} href="https://chatgpt.com/" target="_blank" rel="noreferrer"><Icon name="external" size={16}/>Abrir ChatGPT</a></div>
    {manualPrompt && <section className="grid min-w-0 gap-3">
      <div className="flex items-center justify-between gap-3"><h4 className="!m-0 !text-whx-body !font-semibold">Prompt preparado</h4><Button icon="copy" disabled={!manualPrompt} onClick={() => void copy(manualPrompt)}>Copiar</Button></div>
      <pre className="!m-0 max-h-48 min-h-24 overflow-auto whitespace-pre-wrap rounded-xl border border-whx-border bg-whx-surface p-5 font-mono !text-whx-label !leading-relaxed !text-whx-soft">{manualPrompt}</pre>
    </section>}
    <details className="rounded-lg border border-whx-border bg-whx-surface p-4"><summary className="cursor-pointer text-whx-label font-medium text-whx-soft">Manual plan import</summary><section className="mt-4 grid gap-3">
      <label className="text-whx-body font-semibold" htmlFor="manual-json">Plano JSON recebido</label>
      <textarea id="manual-json" className="!min-h-32 !w-full !resize-y !rounded-xl !border !border-whx-border !bg-whx-surface !p-4 !font-mono !text-whx-label !text-whx-text focus:!outline-whx-focus" spellCheck={false} value={manualJSON} onChange={(event) => setManualJSON(event.target.value)} placeholder={'{\n  "protocol": "harness.execution/v1",\n  ...\n}'}/>
      <div className="flex justify-end"><Button tone="primary" disabled={busy || !manualJSON.trim()} onClick={() => void onManualPlan(manualJSON)}>Validar plano no Harness</Button></div>
    </section></details>
  </div>
}
