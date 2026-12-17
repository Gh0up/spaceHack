import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ROOT, validateManifest, alive } from './core.mjs';
import { privateDirectory } from './legacy/tunnel-private.mjs';
import { registerProtocol, autostart } from './platform.mjs';
const source = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  remove = ['uninstall', 'uninstall-prepare'].includes(process.argv[2]);
if (remove) {
  if (
    fs.existsSync(path.join(ROOT, 'daemon.lock')) &&
    alive(JSON.parse(fs.readFileSync(path.join(ROOT, 'daemon.lock'))).pid)
  )
    throw Error('Сначала выполните space-agent stop');
  autostart(false);
  registerProtocol(false);
  if (process.platform === 'win32') {
    console.log(
      'Автозапуск и обработчик отключены. Launcher завершит удаление файлов. Отзовите доступ в кабинете Space.',
    );
  } else {
    fs.rmSync(ROOT, { recursive: true, force: true });
    console.log('Space Agent удалён. Отзовите доступ компьютера в кабинете Space.');
  }
} else {
  const manifest = validateManifest(source);
  privateDirectory(ROOT);
  privateDirectory(path.join(ROOT, 'devices'));
  if (
    fs.existsSync(path.join(ROOT, 'daemon.lock')) &&
    alive(JSON.parse(fs.readFileSync(path.join(ROOT, 'daemon.lock'))).pid)
  )
    throw Error('Перед обновлением выполните space-agent stop');
  const digest = createHash('sha256')
      .update(fs.readFileSync(path.join(source, 'manifest.json')))
      .digest('hex')
      .slice(0, 16),
    dest = path.join(ROOT, 'releases', digest);
  fs.mkdirSync(dest, { recursive: true, mode: 0o700 });
  // Copy only manifest entries, never arbitrary files from the download directory.
  for (const name of [...Object.keys(manifest.files), 'manifest.json']) {
    const file = path.join(dest, name);
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    fs.copyFileSync(path.join(source, name), file);
  }
  if (process.platform !== 'win32')
    for (const f of ['node', 'frpc']) fs.chmodSync(path.join(dest, f), 0o700);
  validateManifest(dest);
  fs.writeFileSync(
    path.join(ROOT, 'installation.json'),
    JSON.stringify({ release: dest, version: manifest.version, target: manifest.target }),
    { mode: 0o600 },
  );
  registerProtocol(true);
  console.log('Space Agent установлен. Вернитесь в Space и нажмите «Открыть Space Agent».');
  console.log(
    'CLI: ' + path.join(ROOT, process.platform === 'win32' ? 'space-agent.cmd' : 'space-agent'),
  );
  console.log('Автозапуск выключен. Включение: space-agent autostart on');
}
