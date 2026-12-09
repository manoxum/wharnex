// Copia o Desktop do Wharnex (services/desktop, na raiz do repositório) para desk/desktop-shell/wharnex, sem node_modules nem testes.
import { cpSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { startupThemeTokens } from '../../../services/desktop/splash/appearance/index.mjs'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const src = path.resolve(here, '../../../services/desktop')
const dst = path.resolve(here, '../wharnex')
if (!existsSync(path.join(src, 'main.mjs'))) throw new Error(`services/desktop não encontrado em ${src}`)
rmSync(dst, { recursive: true, force: true })
cpSync(src, dst, {
  recursive: true,
  filter: (p) => {
    const rel = path.relative(src, p)
    return !(rel.split(path.sep).includes('node_modules') || /\.test\.(mjs|cjs|js)$/.test(rel) || rel === 'package-lock.json' || rel.startsWith('apparmor'))
  },
})
writeFileSync(path.join(dst, 'splash/appearance/theme-tokens.css'), startupThemeTokens())
const shared = path.resolve(dst, '../shared/appearance')
rmSync(shared, { recursive: true, force: true })
cpSync(path.resolve(here, '../../../services/shared/appearance'), shared, { recursive: true, filter: file => !/\.test\.mjs$/.test(file) })
// O package.json copiado mantém "type": "module" (necessário para os .mjs) mas não deve disparar scripts nem devDependencies.
console.log(`staged ${dst}`)
