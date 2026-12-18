import { randomBytes, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { CODE_ROOT } from '../src/runtime-paths.js';
import { CODEX_BASE } from '../src/codex-chat.js';

const data = path.join(process.env.LOCALAPPDATA, 'HakimiCodex');
const state = path.join(data, 'state');
fs.mkdirSync(state, { recursive: true });
const config = path.join(data, 'config.json');
if (!fs.existsSync(config)) {
  const cfg = JSON.parse(fs.readFileSync(path.join(CODE_ROOT, 'config.example.json'), 'utf8'));
  cfg.consolePort = 3121;
  cfg.workspaceTitle = '哈基龙';
  cfg.agy.backendMode = 'openai-compat';
  cfg.agy.model = 'codex-local';
  cfg.agy.externalApi = { openaiBaseUrl: CODEX_BASE, openaiModel: 'codex-local' };
  fs.writeFileSync(config, JSON.stringify(cfg, null, 2), { flag: 'wx' });
  fs.writeFileSync(path.join(state, 'current-role.json'), JSON.stringify({ role: '哈基龙', mode: 'active' }), { flag: 'wx' });
  fs.writeFileSync(path.join(state, 'mode.json'), JSON.stringify({ mode: 'chat' }), { flag: 'wx' });
}
const cfg = JSON.parse(fs.readFileSync(config, 'utf8'));
const base = 'http://127.0.0.1:' + cfg.consolePort;
async function online() {
  const res = await fetch(base + '/api/status', { signal: AbortSignal.timeout(1500) }).catch(() => null);
  if (!res) return false;
  if (res.status !== 401 || res.headers.get('x-hakimi-instance') !== 'codex') {
    throw new Error('该端口已被其他服务占用');
  }
  return true;
}
if (!await online()) {
  const child = spawn(process.execPath, ['src/bridge.js'], {
    cwd: CODE_ROOT, detached: true, windowsHide: true, stdio: 'ignore',
    env: { ...process.env, QQ_CAT_DATA_DIR: data, HAKIMI_CODEX: '1' },
  });
  child.unref();
  for (let i = 0; i < 60; i++) {
    await delay(250);
    if (await online()) break;
    if (child.exitCode !== null) break;
  }
  if (!await online()) throw new Error('启动失败，请检查 ' + state);
}
const ticket = randomBytes(32).toString('hex');
const hash = createHash('sha256').update(ticket).digest('hex');
fs.writeFileSync(path.join(state, 'codex-login'), hash);
console.log(base + '/?codexLogin=' + ticket);
