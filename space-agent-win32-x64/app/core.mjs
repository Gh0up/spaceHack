import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { createHash } from 'node:crypto';
export const ORIGIN = 'https://space.sea-ailab.ru';
export const ROOT =
  process.env.SPACE_AGENT_HOME ??
  (process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA ?? os.homedir(), 'SpaceAgent')
    : path.join(os.homedir(), '.space-agent'));
export function connectionLink(text) {
  const u = new URL(text);
  if (
    text.length > 4096 ||
    u.protocol !== 'space-agent:' ||
    u.hostname !== 'connect' ||
    u.username ||
    u.password ||
    u.port ||
    !['', '/'].includes(u.pathname) ||
    u.hash
  )
    throw Error('Неверная ссылка Space Agent');
  if (
    [...u.searchParams.keys()].some((k) => k !== 'code') ||
    u.searchParams.getAll('code').length !== 1
  )
    throw Error('Неверные параметры подключения');
  const grant = u.searchParams.get('code');
  if (!/^[A-Za-z0-9_-]{43}$/.test(grant)) throw Error('Неверный код подключения');
  return grant;
}
export function validateManifest(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  if (
    m.version !== '0.1.0' ||
    m.target !== process.platform + '-' + process.arch ||
    !m.files ||
    Object.keys(m.files).length > 100
  )
    throw Error('Неподдерживаемая сборка');
  for (const [name, hash] of Object.entries(m.files)) {
    if (
      !/^[a-zA-Z0-9_./-]+$/.test(name) ||
      name.split('/').some((p) => p === '..' || !p) ||
      path.isAbsolute(name) ||
      !/^[a-f0-9]{64}$/.test(hash)
    )
      throw Error('Неверный manifest');
    const file = path.join(dir, name),
      s = fs.lstatSync(file);
    if (
      !s.isFile() ||
      s.isSymbolicLink() ||
      createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== hash
    )
      throw Error('Повреждена сборка: ' + name);
  }
  return m;
}
export function portCheck(port, timeout = 2000) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw Error('Неверный локальный порт');
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeout, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}
export function alive(pid) {
  if (!Number.isInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}
export function acquireLock(file) {
  try {
    fs.writeFileSync(file, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    let old;
    try {
      old = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      throw Error('Повреждён lock; остановите агент перед восстановлением');
    }
    if (alive(old.pid)) throw Error('Space Agent уже запущен');
    fs.unlinkSync(file);
    fs.writeFileSync(file, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 });
  }
  return () => fs.rmSync(file, { force: true });
}
