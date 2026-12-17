import { powershellEnvironment } from './legacy/tunnel-private.mjs';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
export async function confirm(text) {
  if (process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return /^(yes|да)$/i.test(
        (await rl.question(text + '\nПодключить? Введите да / yes: ')).trim(),
      );
    } finally {
      rl.close();
    }
  }
  try {
    if (process.platform === 'darwin') {
      const script =
        'on run argv\nset r to display dialog (item 1 of argv) buttons {"Отмена", "Подключить"} default button "Отмена" with title "Space Agent"\nreturn button returned of r\nend run';
      return (
        execFileSync('/usr/bin/osascript', ['-e', script, text], {
          encoding: 'utf8',
          timeout: 120000,
        }).trim() === 'Подключить'
      );
    }
    if (process.platform === 'win32') {
      const code =
        "Add-Type -AssemblyName PresentationFramework;$r=[System.Windows.MessageBox]::Show($env:SPACE_CONFIRM_TEXT,'Space Agent','YesNo','Question','No');if($r -ne 'Yes'){exit 1}";
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', code], {
        env: powershellEnvironment({ SPACE_CONFIRM_TEXT: text }),
        stdio: 'ignore',
        timeout: 120000,
      });
      return true;
    }
  } catch {
    return false;
  }
  throw Error('Откройте терминал и выполните space-agent connect');
}
