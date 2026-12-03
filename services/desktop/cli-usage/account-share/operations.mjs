import path from 'node:path'
import { sealAccount, unsealAccount, MAX_CREDENTIAL_BYTES, MAX_PACKAGE_BYTES } from './codec.mjs'
import { boundedFile, credentialPath, installProfile, privateWrite } from './files.mjs'

/** Secret bytes never leave this main-process boundary except as an encrypted file. */
export function createAccountShareOperations({ app, dialog }, options = {}) {
  const validate = (query) => {
    if ((query?.kind && query.kind !== 'permanent') || query?.expiresAt !== undefined || query?.maxTokens !== undefined) throw new Error('A partilha temporária requer uma sessão remota controlada; não pode exportar credenciais.')
    if (query?.humanConfirmed !== true || !['codex', 'claude'].includes(query?.engine)) throw new Error('A partilha de sessão requer uma ação humana explícita e um engine válido.')
  }
  return {
    exportSession: async (window, query) => {
      validate(query)
      const file = credentialPath(query.engine, query.accountId, options)
      const output = await dialog.showSaveDialog(window, { title: 'Exportar sessão da conta CLI', defaultPath: path.join(app.getPath('downloads'), `wharnex-${query.engine}-session.whxa`), filters: [{ name: 'Wharnex CLI Account Session', extensions: ['whxa'] }] })
      if (output.canceled || !output.filePath) return { cancelled: true }
      let credential
      try { credential = await boundedFile(file, MAX_CREDENTIAL_BYTES) }
      catch { throw new Error('Não foi encontrada uma sessão guardada em ficheiro para exportar. Inicie sessão pela CLI; sessões apenas no chaveiro do sistema não são suportadas.') }
      try {
        const archive = await sealAccount(query.engine, credential, query.password)
        await privateWrite(output.filePath, archive)
        return { cancelled: false, filename: path.basename(output.filePath) }
      } finally { credential.fill(0) }
    },
    importSession: async (window, query) => {
      validate(query)
      const input = await dialog.showOpenDialog(window, { title: 'Importar sessão da conta CLI', defaultPath: app.getPath('downloads'), properties: ['openFile'], filters: [{ name: 'Wharnex CLI Account Session', extensions: ['whxa'] }] })
      if (input.canceled || !input.filePaths?.length) return { cancelled: true }
      const archive = await boundedFile(input.filePaths[0], MAX_PACKAGE_BYTES)
      const credential = await unsealAccount(archive, query.engine, query.password)
      try { return { cancelled: false, accountId: await installProfile(query.engine, credential, options) } }
      finally { credential.fill(0) }
    },
  }
}
