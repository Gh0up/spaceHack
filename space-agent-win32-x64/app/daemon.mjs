import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { ROOT, acquireLock, alive, portCheck } from './core.mjs';
const file = (name) => path.join(ROOT, name);
const uuid = /^[a-f0-9-]{36}$/;
export async function control(action) {
  const c = JSON.parse(fs.readFileSync(file('control.json'), 'utf8'));
  if (
    !Number.isInteger(c.port) ||
    c.port < 1024 ||
    c.port > 65535 ||
    !/^[a-f0-9]{64}$/.test(c.token)
  )
    throw Error('Неверное состояние агента');
  const r = await fetch('http://127.0.0.1:' + c.port + '/' + action, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + c.token },
    signal: AbortSignal.timeout(3000),
  });
  if (!r.ok) throw Error('Агент недоступен');
  return r.json();
}
export async function run(cli) {
  const release = acquireLock(file('daemon.lock')),
    workers = new Map();
  let stopping = false,
    timer,
    server;
  async function scan() {
    if (stopping) return;
    for (const name of fs.readdirSync(file('devices'))) {
      if (!/^[a-f0-9-]{36}\.json$/.test(name)) continue;
      const id = name.slice(0, -5);
      if (workers.has(id)) continue;
      const lock = file('devices/' + name + '.lock'),
        pidFile = file('devices/' + id + '.worker');
      if (fs.existsSync(pidFile)) {
        const old = Number(fs.readFileSync(pidFile, 'utf8'));
        if (alive(old)) continue;
        fs.rmSync(pidFile, { force: true });
      }
      fs.rmSync(lock, { force: true });
      const child = spawn(process.execPath, [cli, 'worker', id], {
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        windowsHide: true,
      });
      workers.set(id, child);
      fs.writeFileSync(pidFile, String(child.pid), { mode: 0o600 });
      child.on('error', () => {});
      child.on('exit', (code) => {
        fs.rmSync(pidFile, { force: true });
        if (code === 75 && !stopping)
          setTimeout(() => {
            workers.delete(id);
          }, 15000).unref(); /* Terminal errors require explicit restart. */
      });
    }
  }
  const token = randomBytes(32).toString('hex');
  async function stop() {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    server?.close();
    for (const child of workers.values()) if (child.connected) child.send('stop');
    await Promise.all(
      [...workers.values()].map(async (child) => {
        for (let n = 0; n < 50 && child.exitCode === null && child.signalCode === null; n++)
          await delay(100);
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      }),
    );
    fs.rmSync(file('control.json'), { force: true });
    release();
  }
  try {
    server = http.createServer(async (req, res) => {
      const auth = Buffer.from(String(req.headers.authorization ?? '')),
        expected = Buffer.from('Bearer ' + token);
      if (
        req.method !== 'POST' ||
        req.headers.origin ||
        auth.length !== expected.length ||
        !timingSafeEqual(auth, expected)
      ) {
        res.writeHead(403).end();
        return;
      }
      if (req.url === '/status') {
        const items = [];
        for (const [id, child] of workers) {
          let state;
          try {
            state = JSON.parse(fs.readFileSync(file('devices/' + id + '.status'), 'utf8'));
          } catch {}
          items.push({
            id,
            agentRunning: child.exitCode === null && child.signalCode === null,
            ...state,
          });
        }
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ running: true, items }));
      } else if (req.url === '/stop') {
        res.end('{"stopped":true}');
        void stop();
      } else {
        res.writeHead(404).end();
      }
    });
    server.requestTimeout = 5000;
    server.headersTimeout = 5000;
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    fs.writeFileSync(file('control.json'), JSON.stringify({ port: server.address().port, token }), {
      mode: 0o600,
    });
    await scan();
    timer = setInterval(() => {
      void scan();
    }, 2000);
    process.once('SIGTERM', () => void stop());
    process.once('SIGINT', () => void stop());
  } catch (e) {
    await stop();
    throw e;
  }
}
export async function worker(id, connect, privateCredential) {
  if (!uuid.test(id)) throw Error('Неверное устройство');
  const credential = file('devices/' + id + '.json'),
    status = file('devices/' + id + '.status');
  process.on('message', (message) => {
    if (message === 'stop') process.emit('SIGTERM');
  });
  process.on('disconnect', () => process.emit('SIGTERM'));
  const saved = privateCredential(credential);
  // cli passes the actual packaged executable; status never claims transport online.
  const binary = process.env.SPACE_AGENT_FRPC;
  if (!binary || !path.isAbsolute(binary)) throw Error('Транспорт не найден');
  let stopped = false;
  process.once('SIGTERM', () => {
    stopped = true;
  });
  const write = async (phase) =>
    fs.writeFileSync(
      status,
      JSON.stringify({
        phase,
        localPort: saved.localPort,
        backendReachable: await portCheck(saved.localPort),
        checkedAt: new Date().toISOString(),
      }),
      { mode: 0o600 },
    );
  let timer = setInterval(() => {
    void write('agent_running').catch(() => {});
  }, 10000);
  try {
    await write('agent_running');
    if (stopped) return;
    await connect(credential, saved.origin, binary, saved.localPort);
    await write('stopped');
  } catch (e) {
    await write(e.retryable ? 'network_unavailable' : 'needs_reconnect');
    process.exitCode = e.retryable ? 75 : 1;
  } finally {
    clearInterval(timer);
    if (process.connected) process.disconnect();
  }
}
