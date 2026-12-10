import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import net from 'node:net';

const DEFAULT_TIMEOUT = 30000;

export function createClient(mdmHome) {
  const dataDir = join(mdmHome, 'data');
  const ipcPath = join(dataDir, 'ipc.json');

  function readIpc() {
    if (!existsSync(ipcPath)) {
      return { ok: false, reason: 'not-running', message: 'Mister Download Manager is not running (no ipc.json). Start it first.' };
    }
    let ipc;
    try {
      ipc = JSON.parse(readFileSync(ipcPath, 'utf8'));
    } catch (error) {
      return { ok: false, reason: 'bad-ipc', message: `Cannot read ipc.json: ${error.message}` };
    }
    if (!ipc || !ipc.port || !ipc.token) {
      return { ok: false, reason: 'bad-ipc', message: 'ipc.json is missing port or token.' };
    }
    return { ok: true, port: ipc.port, token: ipc.token };
  }

  function request(fields) {
    const ipc = readIpc();
    if (!ipc.ok) return Promise.resolve(ipc);

    const payload = JSON.stringify({ token: ipc.token, ...fields }) + '\n';

    return new Promise((resolve) => {
      const socket = net.connect({ host: '127.0.0.1', port: ipc.port });
      socket.setTimeout(DEFAULT_TIMEOUT);
      let buf = '';
      socket.on('connect', () => socket.write(payload));
      socket.on('data', (chunk) => { buf += chunk; });
      socket.on('end', () => resolve(parseResponse(buf)));
      socket.on('timeout', () => {
        socket.destroy();
        resolve({ ok: false, reason: 'timeout', message: `MDM did not answer within ${DEFAULT_TIMEOUT} ms.` });
      });
      socket.on('error', (error) => {
        socket.destroy();
        resolve({ ok: false, reason: 'io', message: `Cannot reach MDM: ${error.message}` });
      });
    });
  }

  function parseResponse(text) {
    const line = String(text).trim().split('\n')[0];
    if (!line) return { ok: false, reason: 'empty', message: 'MDM returned an empty response.' };
    let data;
    try {
      data = JSON.parse(line);
    } catch {
      // 有些命令只回一个词：ok / denied / pending
      return line === 'ok'
        ? { ok: true, message: line }
        : { ok: false, reason: line, message: line };
    }
    if (data && typeof data === 'object' && data.error) {
      return { ok: false, reason: 'mdm', message: String(data.error) };
    }
    return { ok: true, ...data };
  }

  return { request, readIpc };
}
