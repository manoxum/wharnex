import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
const root=fileURLToPath(new URL('../../../',import.meta.url))
function fixture(t){const state=mkdtempSync(path.join(tmpdir(),'wharnex-storage-'));t.after(()=>rmSync(state,{recursive:true,force:true}));return state}
function select(state,{requested='auto',volume=false,command='storage_database_engine'}={}){
 return spawnSync('sh',['-ec',`. "$ROOT/scripts/stack/storage/index.sh"; docker(){ return "$VOLUME_STATUS"; }; ${command}`],{encoding:'utf8',env:{...process.env,ROOT:root,STATE_DIR:state,STACK_ENV:path.join(state,'stack.env'),MIGRATION_MARKER:path.join(state,'old-pg'),POSTGRES_RECONCILE_MARKER:path.join(state,'reconciled-pg'),LEGACY_DATA:path.join(state,'postgres'),POSTGRES_VOLUME:'test-only',WHARNEX_DATABASE_ENGINE:requested,VOLUME_STATUS:volume?'0':'1'}})
}
test('fresh Docker stacks select SQLite without a PostgreSQL service',t=>{
 const state=fixture(t),result=select(state)
 assert.equal(result.status,0,result.stderr);assert.equal(result.stdout.trim(),'sqlite')
 assert.equal(select(state,{command:'storage_durable_services'}).stdout.trim(),'minio')
})
test('old PostgreSQL data cannot be replaced by an unverified SQLite selection',t=>{
 const state=fixture(t);writeFileSync(path.join(state,'old-pg'),'existing')
 assert.equal(select(state).stdout.trim(),'postgres')
 assert.notEqual(select(state,{requested:'sqlite'}).status,0)
 writeFileSync(path.join(state,'wharnex.sqlite'),'unverified fixture')
 assert.equal(select(state).stdout.trim(),'postgres')
 writeFileSync(path.join(state,'wharnex.sqlite.migration.json'),'setting: true')
 assert.equal(select(state).stdout.trim(),'postgres')
 writeFileSync(path.join(state,'wharnex.sqlite.migration.json'),' {"version":1,"verified":true}')
 assert.equal(select(state).stdout.trim(),'postgres')
 writeFileSync(path.join(state,'wharnex.sqlite.migration.json'),'{"version":1,"verified":true,"report":{"tables":[]}}\n')
 assert.equal(select(state).stdout.trim(),'sqlite')
})
test('an already selected SQLite stack never rolls back to a stale PostgreSQL volume',t=>{
 const state=fixture(t);writeFileSync(path.join(state,'stack.env'),'WHARNEX_DATABASE_ENGINE=sqlite\n')
 assert.equal(select(state,{volume:true}).stdout.trim(),'sqlite')
})
test('SQLite file URL escapes delimiters while retaining the chosen state directory',t=>{
 const state=fixture(t),result=select(state,{command:'storage_database_url sqlite unused'})
 assert.equal(result.stdout.trim(),'sqlite:'+path.join(state,'wharnex.sqlite'))
})
