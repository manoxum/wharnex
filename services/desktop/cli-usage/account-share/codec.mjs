import { randomBytes, scrypt, createCipheriv, createDecipheriv } from 'node:crypto'
import { promisify } from 'node:util'
const derive = promisify(scrypt)
export const MAX_CREDENTIAL_BYTES = 1024 * 1024
export const MAX_PACKAGE_BYTES = 2 * 1024 * 1024
const FORMAT = 'wharnex.cli-account/v1'
const engines = new Set(['codex', 'claude'])
function passwordBytes(password) {
  if (typeof password !== 'string' || password.length > 1024 || Buffer.byteLength(password) > 1024 || [...password].length < 12) throw new Error('Use uma palavra-passe de pelo menos 12 caracteres e até 1024 bytes.')
}
const keyFor = (password, salt) => derive(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
const aad = (engine) => Buffer.from(`${FORMAT}:${engine}:permanent`)

export async function sealAccount(engine, credential, password) {
  passwordBytes(password)
  if (!engines.has(engine) || !Buffer.isBuffer(credential) || !credential.length || credential.length > MAX_CREDENTIAL_BYTES) throw new Error('Sessão CLI inválida ou superior a 1 MiB.')
  const salt = randomBytes(16), nonce = randomBytes(12), key = await keyFor(password, salt)
  try {
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(aad(engine))
    const encrypted = Buffer.concat([cipher.update(credential), cipher.final()])
    return Buffer.from(JSON.stringify({ format: FORMAT, kind: 'permanent', engine, salt: salt.toString('hex'), nonce: nonce.toString('hex'),
      tag: cipher.getAuthTag().toString('hex'), ciphertext: encrypted.toString('base64') }))
  } finally { key.fill(0) }
}

export async function unsealAccount(raw, engine, password) {
  passwordBytes(password)
  if (!Buffer.isBuffer(raw) || raw.length > MAX_PACKAGE_BYTES) throw new Error('Ficheiro de sessão inválido ou superior a 2 MiB.')
  let record
  try { record = JSON.parse(raw.toString('utf8')) } catch { throw new Error('Formato de sessão Wharnex inválido.') }
  if (!record || Array.isArray(record) || Object.keys(record).sort().join(',') !== 'ciphertext,engine,format,kind,nonce,salt,tag' ||
    [record.salt, record.nonce, record.tag].some((value) => typeof value !== 'string') || record.format !== FORMAT || record.kind !== 'permanent' || !engines.has(record.engine) || record.engine !== engine ||
    !/^[0-9a-f]{32}$/.test(record.salt) || !/^[0-9a-f]{24}$/.test(record.nonce) || !/^[0-9a-f]{32}$/.test(record.tag) ||
    typeof record.ciphertext !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(record.ciphertext)) throw new Error('Formato inválido ou sessão de outro engine.')
  const ciphertext = Buffer.from(record.ciphertext, 'base64')
  if (ciphertext.length > MAX_CREDENTIAL_BYTES || ciphertext.toString('base64') !== record.ciphertext) throw new Error('Conteúdo de sessão inválido.')
  const key = await keyFor(password, Buffer.from(record.salt, 'hex'))
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(record.nonce, 'hex'))
    decipher.setAAD(aad(engine)); decipher.setAuthTag(Buffer.from(record.tag, 'hex'))
    return Buffer.concat([decipher.update(ciphertext), decipher.final()])
  } catch { throw new Error('Palavra-passe incorreta ou ficheiro de sessão alterado.') }
  finally { key.fill(0) }
}
