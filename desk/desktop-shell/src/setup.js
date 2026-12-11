// Esquema e persistência do setup inicial. Sem dependências de Electron (testável com node --test).
// O resultado é <WHARNEX_DESK_DATA>/setup.env, lido pelo launcher ao arrancar os serviços
// (prevalece sobre os valores por omissão e sobre secrets.env; valores vazios são ignorados).
const fs = require('fs');
const path = require('path');

const SETUP_VERSION = '1';
const INSTANCE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const IMAGE = /^[A-Za-z0-9][A-Za-z0-9._\/:@-]{0,199}$/;
const DOCKER_HOST_OK = /^(unix:\/\/\/[^\s]+|npipe:\/\/[^\s]+|tcp:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{1,5})$/;

const STEPS = [
  {
    id: 'access', title: 'Acesso',
    description: 'Portas locais (apenas 127.0.0.1) e etiqueta desta instância.',
    fields: [
      { key: 'WHARNEX_PORT_GATEWAY', label: 'Porta da aplicação', type: 'number', default: '6971', required: true,
        help: 'Endereço: http://127.0.0.1:<porta>.' },
      { key: 'WHARNEX_PORT_REMOTE', label: 'Porta do acesso remoto (webapp)', type: 'number', default: '6970', required: true,
        help: 'Origem usada pelos túneis; continua ligada só a 127.0.0.1.' },
      { key: 'WHARNESS_INSTANCE_ID', label: 'Etiqueta da instância', type: 'text', default: '', placeholder: 'ex.: portatil',
        help: 'Opcional. Letras, números, "-" e "_".' },
    ],
  },
  {
    id: 'planner', title: 'Planeador',
    description: 'Como o Wharnex obtém os planos. "manual" não precisa de chave.',
    fields: [
      { key: 'HARNESS_PLANNER', label: 'Planeador', type: 'select', options: ['manual', 'openai'], default: 'manual', required: true },
      { key: 'OPENAI_API_KEY', label: 'Chave da API OpenAI', type: 'password', default: '', help: 'Obrigatória com o planeador "openai".' },
      { key: 'OPENAI_MODEL', label: 'Modelo', type: 'text', default: 'gpt-5.6-sol' },
      { key: 'OPENAI_BASE_URL', label: 'URL base da API', type: 'url', default: 'https://api.openai.com/v1' },
    ],
  },
  {
    id: 'execution', title: 'Execução',
    description: 'Onde correm os comandos dos planos. Sem Docker, o modo "local" executa diretamente na sua máquina, sem fronteira de contentor.',
    fields: [
      { key: 'HARNESS_SANDBOX', label: 'Ambiente de execução', type: 'select', options: ['local', 'docker'], default: 'docker', required: true,
        help: '"docker" usa contentores (requer Docker e a imagem do runner); "local" corre no seu utilizador.' },
      { key: 'HARNESS_ALLOW_LOCAL_SANDBOX', label: 'Aceito executar comandos localmente, sem isolamento de contentor', type: 'bool', default: 'false',
        help: 'Obrigatório para o modo "local". Use só em projetos de confiança.' },
      { key: 'HARNESS_RUNNER_IMAGE', label: 'Imagem do runner (modo docker)', type: 'text', default: 'kernl-runner:local' },
      { key: 'WHARNESS_PROJECT_EXECUTION_CONCURRENCY', label: 'Execuções simultâneas por projeto', type: 'number', default: '1', min: 1, max: 8, required: true },
    ],
  },
  {
    id: 'terminal', title: 'Terminal e CLI',
    description: 'No Windows, os terminais usam ConPTY e Git Bash. Pode concluir agora e ajustar estes caminhos em Definições → Workspace → Runtime nativo.',
    fields: [
      { key: 'WHARNEX_TERMINAL_SHELL', label: 'Git Bash (bash.exe)', type: 'text', default: '', help: 'Vazio deteta Git for Windows automaticamente. Instale Git for Windows para usar o Codex e o terminal.' },
      { key: 'WHARNEX_TOOLS_DIR', label: 'Pasta adicional de ferramentas', type: 'text', default: '', help: 'Opcional. Pasta que contém codex.cmd, claude.exe ou docker.exe.' },
    ],
  },
  {
    id: 'docker', title: 'Docker (opcional)',
    description: 'Para usar Docker no Windows, instale e inicie Docker Desktop com contentores Linux. Sem ligação, as ferramentas Docker ficam ocultas. Pode configurar depois nas Definições.',
    fields: [
      { key: 'WHARNEX_DOCKER_ENABLED', label: 'Ativar integração Docker quando o daemon responder', type: 'bool', default: 'true' },
      { key: 'WHARNEX_DOCKER_CONTEXT', label: 'Contexto Docker', type: 'text', default: '', help: 'Ex.: desktop-linux. Vazio usa o contexto local predefinido.' },
      { key: 'WHARNEX_DOCKER_HOST', label: 'DOCKER_HOST', type: 'text', default: '', placeholder: 'vazio = predefinição do sistema',
        help: 'unix:///…, npipe://… ou tcp://127.0.0.1:2375. Deixe vazio para usar o daemon local por omissão.' },
    ],
  },
];

const FIELDS = STEPS.flatMap((s) => s.fields);

function defaults() {
  return Object.fromEntries(FIELDS.map((f) => [f.key, f.default]));
}

function parseEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function envFile(dataDir) {
  return path.join(dataDir, 'setup.env');
}

function load(dataDir) {
  try { return parseEnv(fs.readFileSync(envFile(dataDir), 'utf8')); } catch { return {}; }
}

/** Configurado = setup.env existe, está marcado como completo e passa a validação atual. */
function isConfigured(dataDir) {
  const v = load(dataDir);
  return v.WHARNEX_SETUP_COMPLETE === '1' && Object.keys(validate({ ...defaults(), ...v })).length === 0;
}

/** Porta do gateway configurada (ou a omissão), para o URL da aplicação. */
function gatewayUrl(dataDir) {
  const v = { ...defaults(), ...load(dataDir) };
  return `http://127.0.0.1:${v.WHARNEX_PORT_GATEWAY}`;
}

/** Devolve { CHAVE: "mensagem" } — vazio quando válido. */
function validate(values) {
  const errors = {};
  const get = (k) => String(values[k] ?? '').trim();
  for (const f of FIELDS) {
    const v = get(f.key);
    if (/[\r\n\0]/.test(v)) { errors[f.key] = 'Valor inválido.'; continue; }
    if (!v) { if (f.required) errors[f.key] = 'Campo obrigatório.'; continue; }
    if (f.type === 'url') {
      try { const u = new URL(v); if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw 0; } catch { errors[f.key] = 'URL http(s) inválida (sem credenciais).'; }
    } else if (f.type === 'number') {
      const lo = f.min ?? 1, hi = f.max ?? 65535;
      if (!/^\d+$/.test(v) || +v < lo || +v > hi) errors[f.key] = f.max ? `Valor entre ${lo} e ${hi}.` : 'Porta inválida (1-65535).';
    } else if (f.type === 'select') {
      if (!f.options.includes(v)) errors[f.key] = 'Opção inválida.';
    } else if (f.type === 'bool') {
      if (v !== 'true' && v !== 'false') errors[f.key] = 'Valor inválido.';
    }
  }
  const inst = get('WHARNESS_INSTANCE_ID');
  if (inst && !INSTANCE.test(inst)) errors.WHARNESS_INSTANCE_ID = 'Use letras, números, "-" e "_" (máx. 64).';
  const img = get('HARNESS_RUNNER_IMAGE');
  if (img && !IMAGE.test(img)) errors.HARNESS_RUNNER_IMAGE = 'Nome de imagem inválido.';
  const dh = get('WHARNEX_DOCKER_HOST');
  if (dh && !DOCKER_HOST_OK.test(dh)) errors.WHARNEX_DOCKER_HOST = 'Use unix:///…, npipe://… ou tcp://127.0.0.1:<porta>.';
  const context = get('WHARNEX_DOCKER_CONTEXT');
  if (context && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(context)) errors.WHARNEX_DOCKER_CONTEXT = 'Contexto inválido.';
  if (context && dh) errors.WHARNEX_DOCKER_CONTEXT = 'Escolha contexto ou DOCKER_HOST.';
  for (const key of ['WHARNEX_TERMINAL_SHELL', 'WHARNEX_TOOLS_DIR']) {
    const value = get(key);
    if (value && !path.isAbsolute(value) && !path.win32.isAbsolute(value)) errors[key] = 'Use um caminho absoluto.';
  }
  if (process.platform === 'win32' && get('WHARNEX_TERMINAL_SHELL') && path.win32.basename(get('WHARNEX_TERMINAL_SHELL')).toLowerCase() !== 'bash.exe') errors.WHARNEX_TERMINAL_SHELL = 'Escolha bash.exe do Git for Windows.';
  const gw = get('WHARNEX_PORT_GATEWAY'), rm = get('WHARNEX_PORT_REMOTE');
  if (gw && rm && gw === rm) errors.WHARNEX_PORT_REMOTE = 'Tem de ser diferente da porta da aplicação.';
  for (const k of ['WHARNEX_PORT_GATEWAY', 'WHARNEX_PORT_REMOTE']) {
    // portas internas fixas dos serviços
    if (!errors[k] && ['6980', '6981', '6982', '6983', '6984', '6985'].includes(get(k))) errors[k] = 'Porta reservada a um serviço interno (6980-6985).';
  }
  if (get('HARNESS_PLANNER') === 'openai' && !get('OPENAI_API_KEY')) errors.OPENAI_API_KEY = 'Indique a chave para usar o planeador "openai".';
  if (get('HARNESS_SANDBOX') === 'local' && get('HARNESS_ALLOW_LOCAL_SANDBOX') !== 'true') {
    errors.HARNESS_ALLOW_LOCAL_SANDBOX = 'Necessário para o modo "local".';
  }
  return errors;
}

/** Grava setup.env de forma atómica (0600). Lança se os valores forem inválidos. */
function save(dataDir, values) {
  const merged = { ...defaults(), ...values };
  const errors = validate(merged);
  if (Object.keys(errors).length) { const e = new Error('Configuração inválida'); e.errors = errors; throw e; }
  const lines = ['# Gerado pelo assistente de configuração do Wharnex Desk', `# ${new Date().toISOString()}`];
  for (const f of FIELDS) lines.push(`${f.key}=${String(merged[f.key] ?? '').trim()}`);
  lines.push(`WHARNEX_SETUP_VERSION=${SETUP_VERSION}`, 'WHARNEX_SETUP_COMPLETE=1');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const file = envFile(dataDir);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, lines.join('\n') + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
  return file;
}

module.exports = { STEPS, FIELDS, defaults, validate, load, save, isConfigured, envFile, gatewayUrl };
