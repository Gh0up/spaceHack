import { randomUUID } from 'node:crypto';
import { assertPrivate } from './legacy/tunnel-private.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { ORIGIN, ROOT, connectionLink, portCheck, acquireLock } from './core.mjs';
import { confirm } from './confirm.mjs';
import { autostart } from './platform.mjs';
import { privateDirectory } from './legacy/tunnel-private.mjs';
import { exchange, saveCredential, privateCredential, connect } from './legacy/tunnel-agent.mjs';
import { control, run, worker } from './daemon.mjs';
const cli = fileURLToPath(import.meta.url),
  dir = path.dirname(cli),
  [command = 'help', arg] = process.argv.slice(2);
process.env.SPACE_AGENT_FRPC = path.resolve(
  dir,
  '..',
  process.platform === 'win32' ? 'frpc.exe' : 'frpc',
);
async function start() {
  try {
    await control('status');
    return;
  } catch {}
  const child = spawn(process.execPath, [cli, 'run'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: process.env,
  });
  child.unref();
  // Windows verifies directory ACLs before opening the control socket.
  // Cold PowerShell startup can exceed three seconds on a normal machine.
  const deadline = Date.now() + 20000;
  for (; Date.now() < deadline; ) {
    await delay(100);
    try {
      await control('status');
      return;
    } catch {}
  }
  throw Error('Не удалось запустить агент. Выполните space-agent run для диагностики.');
}
function confirmationMessage(info) {
  const clean = (s) =>
    String(s)
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .slice(0, 120);
  return (
    'Space · ' +
    ORIGIN +
    '\nПроект: ' +
    clean(info.project) +
    '\nОкружение: ' +
    clean(info.environment) +
    '\nЛокальный backend: 127.0.0.1:' +
    info.localPort +
    '\n\nОпубликованный сайт получит доступ к этому локальному порту. Авторизацию API обеспечивает ваше приложение.'
  );
}
function pendingFile(id) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Неверное подтверждение');
  return path.join(ROOT, 'pending', id + '.json');
}
async function pair(grant, approved) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(grant)) throw Error('Неверный код подключения');
  privateDirectory(ROOT);
  privateDirectory(path.join(ROOT, 'devices'));
  const unlock = acquireLock(path.join(ROOT, 'pair.lock'));
  try {
    const info = await exchange(ORIGIN, 'inspect', { grant });
    if (!Number.isInteger(info.localPort) || info.localPort < 1024 || info.localPort > 65535)
      throw Error('Неверный порт в ответе сервера');
    if (
      approved &&
      ['deviceId', 'projectId', 'environmentId', 'localPort'].some((k) => approved[k] !== info[k])
    )
      throw Error('Параметры подключения изменились');
    if (!approved && !(await confirm(confirmationMessage(info)))) {
      console.log('Подключение отменено.');
      return;
    }
    if (!(await portCheck(info.localPort)))
      throw Error('Backend не отвечает. Запустите его на указанном порту и повторите подключение.');
    const result = await exchange(ORIGIN, 'redeem', { grant });
    if (
      result.deviceId !== info.deviceId ||
      result.projectId !== info.projectId ||
      result.environmentId !== info.environmentId ||
      result.localPort !== info.localPort ||
      !result.transportReady
    )
      throw Error('Назначение транспорта недоступно');
    if (!/^[a-f0-9-]{36}$/.test(result.deviceId)) throw Error('Неверный идентификатор устройства');
    saveCredential(path.join(ROOT, 'devices', result.deviceId + '.json'), {
      ...result,
      origin: ORIGIN,
    });
    await start();
    console.log('Space Agent запущен. Проверьте статус транспорта в кабинете Space.');
  } finally {
    unlock();
  }
}
try {
  if (command === 'help')
    console.log(
      'Space Agent: connect | status | stop | start | autostart on/off | uninstall\nПодключение: нажмите «Открыть Space Agent» в кабинете либо connect и введите код.',
    );
  else if (command === 'prepare') {
    const grant = connectionLink(arg),
      info = await exchange(ORIGIN, 'inspect', { grant });
    privateDirectory(ROOT);
    privateDirectory(path.join(ROOT, 'pending'));
    for (const name of fs.readdirSync(path.join(ROOT, 'pending')))
      if (
        /^[a-f0-9-]{36}\.json$/.test(name) &&
        Date.now() - fs.statSync(path.join(ROOT, 'pending', name)).mtimeMs > 180000
      )
        fs.rmSync(path.join(ROOT, 'pending', name));
    if (fs.readdirSync(path.join(ROOT, 'pending')).length >= 16)
      throw Error('Слишком много ожидающих подключений');
    const id = randomUUID();
    saveCredential(pendingFile(id), { grant, info, expires: Date.now() + 150000 });
    console.log(id + '\n' + confirmationMessage(info));
  } else if (command === 'finish' || command === 'cancel') {
    const file = pendingFile(arg);
    assertPrivate(file);
    const pending = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.unlinkSync(file);
    if (command === 'finish') {
      if (Date.now() > pending.expires) throw Error('Подтверждение истекло');
      await pair(pending.grant, pending.info);
    }
  } else if (command === 'open') await pair(connectionLink(arg));
  else if (command === 'connect') {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    let code;
    try {
      code = (await rl.question('Одноразовый код из Space: ')).trim();
    } finally {
      rl.close();
    }
    await pair(code);
  } else if (command === 'start') await start();
  else if (command === 'run') {
    privateDirectory(ROOT);
    privateDirectory(path.join(ROOT, 'devices'));
    await run(cli);
  } else if (command === 'worker') await worker(arg, connect, privateCredential);
  else if (command === 'status') {
    try {
      console.log(JSON.stringify(await control('status'), null, 2));
    } catch {
      console.log('Space Agent остановлен.');
    }
  } else if (command === 'stop') {
    try {
      await control('stop');
      console.log('Остановка агента запрошена.');
    } catch {
      console.log('Space Agent не запущен.');
    }
  } else if (command === 'autostart') {
    if (!['on', 'off'].includes(arg)) throw Error('Используйте autostart on или off');
    if (arg === 'on') {
      try {
        await control('stop');
        for (let n = 0; n < 80 && fs.existsSync(path.join(ROOT, 'daemon.lock')); n++)
          await delay(100);
      } catch {}
    }
    autostart(arg === 'on');
    if (arg === 'on' && process.platform === 'win32') await start();
    console.log(arg === 'on' ? 'Автозапуск при входе в систему включён.' : 'Автозапуск выключен.');
  } else if (command === 'uninstall' || command === 'uninstall-prepare') {
    if (process.platform === 'win32' && command === 'uninstall')
      throw Error(
        'Для удаления запустите powershell -File "%LOCALAPPDATA%\\SpaceAgent\\uninstall.ps1"',
      );
    await import('./install.mjs?uninstall');
  } else throw Error('Неизвестная команда. Выполните space-agent help');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
