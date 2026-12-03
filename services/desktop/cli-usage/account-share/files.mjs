import { constants } from 'node:fs'
import { open, lstat, mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { cliHome, credentialFile } from '../homes.mjs'
import { accountProfiles } from '../profiles/index.mjs'

async function noLinks(file, missing = false) {
  let current = path.parse(path.resolve(file)).root
  for (const part of path.resolve(file).slice(current.length).split(path.sep)) {
    current = path.join(current, part)
    try { if ((await lstat(current)).isSymbolicLink()) throw new Error('O caminho da sessão não pode conter ligações simbólicas.') }
    catch (error) { if (missing && error.code === 'ENOENT') return; throw error }
  }
}
export async function boundedFile(file, maximum) {
  await noLinks(file)
  const input = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await input.stat()
    if (!info.isFile() || !info.size || info.size > maximum) throw new Error('Ficheiro de sessão vazio, inválido ou demasiado grande.')
    const buffer = Buffer.alloc(maximum + 1)
    let size = 0
    while (size < buffer.length) { const result = await input.read(buffer, size, buffer.length - size, size); if (!result.bytesRead) break; size += result.bytesRead }
    if (size > maximum) { buffer.fill(0); throw new Error('Ficheiro de sessão demasiado grande.') }
    return buffer.subarray(0, size)
  } finally { await input.close() }
}
export async function privateWrite(file, bytes) {
  await noLinks(file, true)
  const temporary = path.join(path.dirname(file), `.wharnex-session-${randomUUID()}`)
  try {
    const output = await open(temporary, 'wx', 0o600)
    try { await output.writeFile(bytes) } finally { await output.close() }
    await rename(temporary, file)
  } finally { await rm(temporary, { force: true }) }
}
export const credentialPath = (engine, accountId, options) => path.join(cliHome(engine, accountId, options), credentialFile(engine))

export async function installProfile(engine, bytes, options = {}) {
  if ((await accountProfiles({ engine }, options)).length >= 8) throw new Error('Limite de oito contas atingido para este engine.')
  const id = `account-${randomUUID()}`
  const directory = cliHome(engine, id, options)
  await noLinks(directory, true)
  await mkdir(path.dirname(directory), { recursive: true, mode: 0o700 })
  await mkdir(directory, { mode: 0o700 })
  try { await privateWrite(path.join(directory, credentialFile(engine)), bytes) }
  catch (error) { await rm(directory, { recursive: true, force: true }); throw error }
  return id
}
