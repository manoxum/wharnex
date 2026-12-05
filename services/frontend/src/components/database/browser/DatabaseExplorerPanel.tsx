import { translate as uiText } from '../../../lib/workspace/localization'
import { EmptyState, Button, PanelHeader, StatusBadge } from '../../presentation/workbench'
import { WorkbenchTabs } from '../../presentation/tabs'
import { useState } from 'react'
import { api } from '../../../lib/transport/http/api'
import { confirmDialog } from '../../../lib/desktop/bridge/appDialog'
import type { PostgresCatalog, PostgresConnectionInput, PostgresQueryResult } from '../../../types'
import { DatabaseDataBrowser } from './DatabaseDataBrowser'
import { DatabaseObjectBrowser } from './DatabaseObjectBrowser'
import { Icon } from '../../presentation/chrome/Icon'
import {
  buildDatabaseMetadata, DATABASE_METADATA_SQL, EMPTY_DATABASE_METADATA, tableDDL, type DatabaseMetadata,
} from './databaseExplorerUtils'

type SavedProfile = Omit<PostgresConnectionInput, 'password'> & { id: string; name: string }
type DatabaseTab = 'connection' | 'objects' | 'data' | 'sql'
type WritePrompt = { title: string; message: string; confirmLabel: string }
const PROFILE_KEY = 'whx.database.postgres-profiles'
const DEFAULT_CONNECTION: PostgresConnectionInput = { host: '127.0.0.1', port: 5432, database: 'postgres', user: 'postgres', password: '', sslmode: 'disable' }

export function DatabaseExplorerPanel({ onError }: { onError: (message: string) => void }) {
  const [profiles, setProfiles] = useState<SavedProfile[]>(loadProfiles)
  const [profileName, setProfileName] = useState('PostgreSQL local')
  const [connection, setConnection] = useState<PostgresConnectionInput>(DEFAULT_CONNECTION)
  const [catalog, setCatalog] = useState<PostgresCatalog>()
  const [metadata, setMetadata] = useState<DatabaseMetadata>(EMPTY_DATABASE_METADATA)
  const [tab, setTab] = useState<DatabaseTab>('connection')
  const [sql, setSQL] = useState('SELECT now();')
  const [ddl, setDDL] = useState(tableDDL())
  const [readOnly, setReadOnly] = useState(true)
  const [result, setResult] = useState<PostgresQueryResult>()
  const [status, setStatus] = useState('')
  const [connected, setConnected] = useState(false)
  const [busy, setBusy] = useState(false)
  const update = <K extends keyof PostgresConnectionInput>(key: K, value: PostgresConnectionInput[K]) => setConnection((current) => ({ ...current, [key]: value }))

  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    setBusy(true)
    try { return await action() } catch (error) { onError(messageOf(error)); return undefined } finally { setBusy(false) }
  }

  async function test() {
    setStatus('A testar ligação...')
    const response = await run(() => api.testPostgres(connection))
    if (response) { setConnected(true); setStatus('Ligação PostgreSQL validada com sucesso.') }
  }

  async function inspect(activateObjects = true) {
    setStatus('A carregar catálogo e metadados...')
    const response = await run(async () => {
      const [nextCatalog, primaryKeys, views, functions, triggers] = await Promise.all([
        api.postgresCatalog(connection),
        api.queryPostgres(connection, DATABASE_METADATA_SQL.primaryKeys, true),
        api.queryPostgres(connection, DATABASE_METADATA_SQL.views, true),
        api.queryPostgres(connection, DATABASE_METADATA_SQL.functions, true),
        api.queryPostgres(connection, DATABASE_METADATA_SQL.triggers, true),
      ])
      return { nextCatalog, metadata: buildDatabaseMetadata({ primaryKeys, views, functions, triggers }) }
    })
    if (!response) return
    setCatalog(response.nextCatalog); setMetadata(response.metadata); setConnected(true)
    setStatus(`${response.nextCatalog.tables.length} tabela(s)/view(s), ${response.metadata.functions.length} função(ões) e ${response.metadata.triggers.length} trigger(s) carregados.`)
    if (activateObjects) setTab('objects')
  }

  async function readSQL(statement: string) {
    const next = await run(() => api.queryPostgres(connection, statement, true))
    if (next) setStatus(`${next.row_count} linha(s) · ${next.duration_ms} ms${next.truncated ? ' · resultado truncado' : ''}`)
    return next
  }

  async function writeSQL(statement: string, prompt: WritePrompt) {
    const ok = await confirmDialog({ title: prompt.title, message: prompt.message, tone: 'warning', confirmLabel: prompt.confirmLabel })
    if (!ok) return undefined
    const next = await run(() => api.queryPostgres(connection, statement, false))
    if (next) setStatus(`Operação concluída · ${next.row_count} linha(s) · ${next.duration_ms} ms`)
    return next
  }

  async function executeConsole() {
    const next = readOnly ? await readSQL(sql) : await writeSQL(sql, { title: 'Executar SQL com escrita?', message: 'Este comando pode alterar estrutura ou dados na base selecionada. Confirme apenas depois de rever o SQL.', confirmLabel: 'Executar SQL' })
    if (next) setResult(next)
  }

  async function applyDDL() {
    const next = await writeSQL(ddl, { title: 'Aplicar alteração de estrutura?', message: 'O DDL selecionado pode criar ou alterar objetos PostgreSQL. Confirme depois de rever todo o comando.', confirmLabel: 'Aplicar DDL' })
    if (next) await inspect(false)
  }

  function saveProfile() {
    const next: SavedProfile = { id: crypto.randomUUID(), name: profileName.trim() || 'PostgreSQL', host: connection.host, port: connection.port, database: connection.database, user: connection.user, sslmode: connection.sslmode }
    const merged = [...profiles.filter((item) => item.name !== next.name), next]
    setProfiles(merged); persistProfiles(merged); setStatus('Perfil guardado sem password.')
  }
  function loadProfile(profile: SavedProfile) {
    setProfileName(profile.name); setConnection({ host: profile.host, port: profile.port, database: profile.database, user: profile.user, password: '', sslmode: profile.sslmode })
    setCatalog(undefined); setMetadata(EMPTY_DATABASE_METADATA); setResult(undefined); setConnected(false); setTab('connection'); setStatus('Perfil carregado. Introduza a password para ligar.')
  }
  function deleteProfile(id: string) { const next = profiles.filter((item) => item.id !== id); setProfiles(next); persistProfiles(next) }

  return <section className="right-tool-panel database-explorer-panel !flex !h-full !min-h-0 !w-full !flex-col !gap-0 !p-0">
    <PanelHeader title="Database Studio" description="PostgreSQL · ligações, objetos e dados." icon="database" actions={<StatusBadge tone={connected ? 'success' : 'neutral'} icon={connected ? 'check' : 'network'}>{uiText(connected ? 'Ligado' : 'Desligado')}</StatusBadge>}/>
    <WorkbenchTabs label="Database Studio" value={tab} onChange={setTab} items={[
      { id: 'connection', label: 'Conexão', icon: 'link' }, { id: 'objects', label: 'Objetos', icon: 'database' },
      { id: 'data', label: 'Dados', icon: 'list' }, { id: 'sql', label: 'SQL', icon: 'code' },
    ]}/>
    {status && <div className="database-status"><span>{status}</span>{catalog && <button type="button" onClick={() => void inspect(false)} disabled={busy} aria-label="Atualizar catálogo"><Icon name="refresh" size={14}/></button>}</div>}
    {tab === 'connection' && <ConnectionPanel profiles={profiles} profileName={profileName} connection={connection} busy={busy} connected={connected} onProfileName={setProfileName} onUpdate={update} onSave={saveProfile} onLoad={loadProfile} onDelete={deleteProfile} onTest={() => void test()} onInspect={() => void inspect()}/>}
    {tab === 'objects' && (catalog ? <DatabaseObjectBrowser catalog={catalog} metadata={metadata} ddl={ddl} busy={busy} onDDL={setDDL} onApplyDDL={() => void applyDDL()}/> : <ConnectEmpty onInspect={() => void inspect()} busy={busy}/>)}
    {tab === 'data' && (catalog ? <DatabaseDataBrowser catalog={catalog} metadata={metadata} busy={busy} onRead={readSQL} onWrite={writeSQL} onError={onError}/> : <ConnectEmpty onInspect={() => void inspect()} busy={busy}/>)}
    {tab === 'sql' && <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 [&>textarea]:!box-border [&>textarea]:!min-h-[240px] [&>textarea]:!w-full [&>textarea]:!shrink-0 [&>textarea]:!resize-y [&>textarea]:!rounded-lg [&>textarea]:!border [&>textarea]:!border-whx-border [&>textarea]:!bg-whx-surface [&>textarea]:!p-4 [&>textarea]:!font-mono [&>textarea]:!text-whx-body [&>textarea]:!leading-relaxed [&>textarea]:!text-whx-text [&>header]:flex [&>header]:items-center [&>header]:justify-between [&>header]:gap-3 [&>header>div]:grid [&>header>div]:gap-1 [&>header_strong]:text-whx-body [&>header_span]:text-whx-caption [&>header_label]:text-whx-label"><header><div><span>{uiText('SQL console')}</span><strong>{uiText('Consulta livre')}</strong></div><label><input type="checkbox" checked={readOnly} onChange={(event) => setReadOnly(event.target.checked)}/> Só leitura</label></header><textarea aria-label="Consulta SQL" value={sql} onChange={(event) => setSQL(event.target.value)} spellCheck={false}/><div className="flex flex-wrap items-center justify-between gap-4 border-t border-whx-border-soft pt-4 text-whx-label text-whx-faint"><span>{uiText(readOnly ? 'Modo protegido: a transação é aberta como read-only.' : 'Modo de escrita: será pedida confirmação antes de executar.')}</span><Button tone="primary" icon="play" disabled={busy || !sql.trim()} onClick={() => void executeConsole()}>{uiText('Executar')}</Button></div>{result && <QueryResult result={result}/>}</div>}
  </section>
}

type ConnectionProps = {
  profiles: SavedProfile[]; profileName: string; connection: PostgresConnectionInput; busy: boolean; connected: boolean
  onProfileName: (value: string) => void; onUpdate: <K extends keyof PostgresConnectionInput>(key: K, value: PostgresConnectionInput[K]) => void
  onSave: () => void; onLoad: (profile: SavedProfile) => void; onDelete: (id: string) => void; onTest: () => void; onInspect: () => void
}
function ConnectionPanel({ profiles, profileName, connection, busy, connected, onProfileName, onUpdate, onSave, onLoad, onDelete, onTest, onInspect }: ConnectionProps) {
  return <div className="@container/database flex min-h-0 flex-1 flex-col gap-0 overflow-auto p-0">
    <div className="grid min-h-16 w-full shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3 [&>div]:grid [&>div]:gap-1 [&_strong]:!text-whx-body [&_strong]:!font-semibold [&_small]:!text-whx-label [&_small]:!text-whx-faint [&>div>span]:text-whx-caption [&>div>span]:text-whx-faint [&>span:last-child]:text-whx-label [&>span:last-child]:text-whx-accent"><span className="grid size-9 place-items-center rounded-lg bg-whx-accent-soft text-whx-accent"><Icon name="database" size={22}/></span><div><span>{uiText('Workspace atual')}</span><strong>{connection.database || 'PostgreSQL'}</strong><small>{connection.user || 'user'}@{connection.host || 'host'}:{connection.port || 5432}</small></div><span className={connected ? 'ready' : ''}>{uiText(connected ? 'Pronto' : 'Configurar')}</span></div>
    <section className="grid w-full shrink-0 gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3 [&>header]:flex [&>header]:flex-wrap [&>header]:items-center [&>header]:justify-between [&>header]:gap-2 [&>header>div]:grid [&>header>div]:gap-1 [&>header_strong]:text-whx-body [&>header_strong]:font-semibold [&>header_span]:text-whx-caption [&>header_span]:text-whx-faint [&>header_small]:text-whx-caption [&>header_small]:text-whx-faint"><header><div><span>{uiText('Perfis')}</span><strong>{uiText('Conexões guardadas')}</strong></div><small>{uiText('Passwords nunca são persistidas')}</small></header><div className="flex flex-wrap gap-3 text-whx-label text-whx-faint [&>div]:grid [&>div]:grid-cols-[minmax(0,1fr)_32px] [&>div]:rounded-lg [&>div]:border [&>div]:border-whx-border [&_button]:!grid [&_button]:!gap-1 [&_button]:!border-0 [&_button]:!bg-transparent [&_button]:!p-3 [&_button]:!text-left [&_button]:!text-whx-label [&_button]:!text-whx-text [&_small]:!text-whx-caption">{profiles.map((profile) => <div key={profile.id}><button type="button" onClick={() => onLoad(profile)}><strong>{profile.name}</strong><small>{profile.user}@{profile.host}:{profile.port}/{profile.database}</small></button><button type="button" onClick={() => onDelete(profile.id)} aria-label={`Eliminar ${profile.name}`}><Icon name="close" size={14}/></button></div>)}{!profiles.length && <span>{uiText('Nenhum perfil guardado.')}</span>}</div></section>
    <section className="grid w-full shrink-0 gap-3 border-0 border-b border-whx-border-soft bg-whx-surface p-3 [&>header]:flex [&>header]:flex-wrap [&>header]:items-center [&>header]:justify-between [&>header]:gap-2 [&>header>div]:grid [&>header>div]:gap-1 [&>header_strong]:text-whx-body [&>header_strong]:font-semibold [&>header_span]:text-whx-caption [&>header_span]:text-whx-faint [&>header_small]:text-whx-caption [&>header_small]:text-whx-faint"><header><div><span>{uiText('Credenciais')}</span><strong>{uiText('Detalhes da ligação')}</strong></div></header><div className="grid gap-3 @min-[650px]/database:grid-cols-2 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-2 [&_label]:text-whx-label [&_label]:text-whx-soft [&_.wide]:col-span-full [&_input]:!box-border [&_input]:!h-9 [&_input]:!min-h-9 [&_input]:!min-w-0 [&_input]:!rounded-lg [&_input]:!border [&_input]:!border-whx-border [&_input]:!bg-whx-control [&_input]:!px-3 [&_input]:!py-2 [&_input]:!font-sans [&_input]:!text-whx-label [&_input]:!text-whx-text [&_select]:!h-9 [&_select]:!min-h-9 [&_select]:!min-w-0 [&_select]:!rounded-lg [&_select]:!border [&_select]:!border-whx-border [&_select]:!bg-whx-control [&_select]:!px-3 [&_select]:!py-2 [&_select]:!text-whx-label [&_select]:!text-whx-text">
      <label className="wide"><span>{uiText('Nome do perfil')}</span><input value={profileName} onChange={(event) => onProfileName(event.target.value)}/></label>
      <label><span>{uiText('Host')}</span><input value={connection.host} onChange={(event) => onUpdate('host', event.target.value)}/></label>
      <label><span>{uiText('Porta')}</span><input type="number" min={1} max={65535} value={connection.port} onChange={(event) => onUpdate('port', Number(event.target.value) || 5432)}/></label>
      <label><span>{uiText('Database')}</span><input value={connection.database} onChange={(event) => onUpdate('database', event.target.value)}/></label>
      <label><span>{uiText('Utilizador')}</span><input value={connection.user} onChange={(event) => onUpdate('user', event.target.value)}/></label>
      <label><span>{uiText('Password')}</span><input type="password" value={connection.password} onChange={(event) => onUpdate('password', event.target.value)} autoComplete="new-password"/></label>
      <label><span>{uiText('SSL mode')}</span><select value={connection.sslmode} onChange={(event) => onUpdate('sslmode', event.target.value as PostgresConnectionInput['sslmode'])}><option>disable</option><option>allow</option><option>prefer</option><option>require</option><option>verify-ca</option><option>verify-full</option></select></label>
    </div><div className="flex flex-wrap justify-end gap-3 border-t border-whx-border-soft pt-5 [&>button]:!inline-flex [&>button]:!min-h-10 [&>button]:!items-center [&>button]:!justify-center [&>button]:!gap-2 [&>button]:!rounded-lg [&>button]:!border [&>button]:!border-whx-border [&>button]:!bg-whx-surface [&>button]:!px-4 [&>button]:!text-whx-label [&>button]:!text-whx-text [&>button]:!shadow-none [&>button.primary]:!border-whx-primary [&>button.primary]:!bg-whx-primary [&>button.primary]:!text-whx-on-primary"><button type="button" disabled={busy} onClick={onSave}><Icon name="save" size={13}/> Guardar perfil</button><button type="button" disabled={busy} onClick={onTest}><Icon name="check" size={13}/> Testar</button><button type="button" className="primary" disabled={busy} onClick={onInspect}><Icon name="database" size={13}/> Ligar e explorar</button></div></section>
  </div>
}

function ConnectEmpty({ onInspect, busy }: { onInspect: () => void; busy: boolean }) {
  return <div className="grid min-h-0 flex-1 place-items-center"><EmptyState icon="database" title={uiText('Ligue à base para abrir o explorador')} description={uiText('Carregue tabelas, views, funções, triggers e chaves primárias para usar as ferramentas visuais.')} action={<Button tone="primary" icon="database" disabled={busy} onClick={onInspect}>{uiText('Ligar e explorar')}</Button>}/></div>
}

function QueryResult({ result }: { result: PostgresQueryResult }) {
  return <section data-database-query-result className="grid min-h-0 gap-3 text-whx-label text-whx-soft"><div>{result.row_count} linha(s){result.truncated ? ' · primeiras 500' : ''}</div>{result.columns.length ? <div className="min-h-0 overflow-auto rounded-lg border border-whx-border"><table className="w-full border-collapse text-left font-mono text-whx-label [&_th]:!border-b [&_th]:!border-whx-border [&_th]:!bg-whx-side [&_th]:!px-4 [&_th]:!py-3 [&_th]:!text-whx-label [&_th]:!font-semibold [&_td]:!border-b [&_td]:!border-whx-border-soft [&_td]:!px-4 [&_td]:!py-3 [&_td]:!text-whx-label"><thead><tr>{result.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{result.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((value, columnIndex) => <td key={columnIndex}>{formatCell(value)}</td>)}</tr>)}</tbody></table></div> : <p>Comando executado sem conjunto de resultados.</p>}</section>
}
function formatCell(value: unknown) { if (value === null) return 'NULL'; if (typeof value === 'object') { try { return JSON.stringify(value) } catch { return String(value) } } return String(value) }
function loadProfiles(): SavedProfile[] { try { const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || '[]'); return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.name === 'string' && typeof item.host === 'string') : [] } catch { return [] } }
function persistProfiles(items: SavedProfile[]) { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(items)) } catch { /* best effort */ } }
function messageOf(error: unknown) { return error instanceof Error ? error.message : String(error) }
