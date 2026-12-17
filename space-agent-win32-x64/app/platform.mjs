import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './core.mjs';
import { powershellEnvironment } from './legacy/tunnel-private.mjs';
export const shellQuote = (s) => "'" + s.replaceAll("'", "'\\''") + "'";
export const xml = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const label = 'com.sealab.space-agent';
function installed() {
  const { release } = JSON.parse(fs.readFileSync(path.join(ROOT, 'installation.json')));
  if (!release.startsWith(ROOT + path.sep + 'releases' + path.sep))
    throw Error('Неверная установка');
  return {
    node: path.join(release, process.platform === 'win32' ? 'node.exe' : 'node'),
    cli: path.join(release, 'app/cli.mjs'),
  };
}
function ps(command, extra = {}) {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    env: powershellEnvironment({ SPACE_AGENT_ROOT: ROOT, ...extra }),
    stdio: 'pipe',
    timeout: 30000,
  });
}
export function registerProtocol(enable) {
  const { node, cli } = installed();
  if (process.platform === 'win32') {
    if (!enable) {
      ps(
        "Remove-Item -LiteralPath 'HKCU:\\Software\\Classes\\space-agent' -Recurse -Force -ErrorAction SilentlyContinue",
      );
      return;
    }
    fs.writeFileSync(path.join(ROOT, 'space-agent.cmd'), `@echo off\r\n"${node}" "${cli}" %*\r\n`);
    fs.writeFileSync(
      path.join(ROOT, 'uninstall.ps1'),
      `$ErrorActionPreference = 'Stop'
$spaceInstallRoot = $PSScriptRoot
$release = (Get-Content -LiteralPath (Join-Path $spaceInstallRoot 'installation.json') -Raw | ConvertFrom-Json).release
Set-Location $env:TEMP
& (Join-Path $release 'node.exe') (Join-Path $release 'app\\cli.mjs') uninstall-prepare
if ($LASTEXITCODE -ne 0) { throw 'Stop Space Agent before uninstalling' }
Remove-Item -LiteralPath $spaceInstallRoot -Recurse -Force
Write-Host 'Space Agent removed. Revoke device access in Space.'
`,
    );
    ps(
      "$p='HKCU:\\Software\\Classes\\space-agent';New-Item $p -Force|Out-Null;Set-Item $p 'URL:Space Agent';New-ItemProperty $p -Name 'URL Protocol' -Value '' -Force|Out-Null;New-Item ($p+'\\shell\\open\\command') -Force|Out-Null;Set-Item ($p+'\\shell\\open\\command') ('\"'+$env:SPACE_NODE+'\" \"'+$env:SPACE_CLI+'\" open \"%1\"')",
      { SPACE_NODE: node, SPACE_CLI: cli },
    );
  } else {
    const launcher = path.join(ROOT, 'space-agent');
    fs.writeFileSync(launcher, `#!/bin/sh\nexec ${shellQuote(node)} ${shellQuote(cli)} "$@"\n`, {
      mode: 0o700,
    });
    if (process.platform === 'darwin') {
      const app = path.join(os.homedir(), 'Applications/Space Agent.app');
      if (!enable) {
        if (fs.existsSync(path.join(app, 'Contents/space-agent-owned')))
          fs.rmSync(app, { recursive: true, force: true });
        return;
      }
      if (fs.existsSync(app) && !fs.existsSync(path.join(app, 'Contents/space-agent-owned')))
        throw Error('Space Agent.app уже существует и не принадлежит установщику');
      fs.mkdirSync(path.dirname(app), { recursive: true });
      const source = path.join(ROOT, 'handler.applescript');
      const fixed = shellQuote(node) + ' ' + shellQuote(cli) + ' ';
      const cmd = (verb) => JSON.stringify(fixed + verb + ' ');
      fs.writeFileSync(
        source,
        `on open location address
set requestId to ""
try
set prepared to do shell script ${cmd('prepare')} & quoted form of address
set requestId to paragraph 1 of prepared
set messageLines to paragraphs 2 thru -1 of prepared
set AppleScript's text item delimiters to linefeed
set messageText to messageLines as text
set AppleScript's text item delimiters to ""
activate
set choice to display dialog messageText buttons {"Отмена", "Подключить"} default button "Отмена" giving up after 120 with title "Space Agent"
if gave up of choice or button returned of choice is "Отмена" then
 do shell script ${cmd('cancel')} & quoted form of requestId
else
 set resultText to do shell script ${cmd('finish')} & quoted form of requestId
 display dialog resultText buttons {"OK"} with title "Space Agent" giving up after 15
end if
on error
 if requestId is not "" then
  try
   do shell script ${cmd('cancel')} & quoted form of requestId
  end try
 end if
 display dialog "Не удалось подключить Space Agent. Проверьте код и локальный backend или используйте CLI connect." buttons {"OK"} with title "Space Agent" giving up after 15
end try
end open location
`,
      );
      fs.rmSync(app, { recursive: true, force: true });
      execFileSync('/usr/bin/osacompile', ['-o', app, source], { stdio: 'pipe' });
      const plist = path.join(app, 'Contents/Info.plist');
      execFileSync('/usr/libexec/PlistBuddy', [
        '-c',
        'Add :CFBundleIdentifier string ' + label,
        plist,
      ]);
      execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Add :CFBundleURLTypes array', plist]);
      execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Add :CFBundleURLTypes:0 dict', plist]);
      execFileSync('/usr/libexec/PlistBuddy', [
        '-c',
        'Add :CFBundleURLTypes:0:CFBundleURLSchemes array',
        plist,
      ]);
      execFileSync('/usr/libexec/PlistBuddy', [
        '-c',
        'Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string space-agent',
        plist,
      ]);
      fs.writeFileSync(path.join(app, 'Contents/space-agent-owned'), '1');
      execFileSync(
        '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister',
        ['-f', app],
        { stdio: 'pipe' },
      );
    } else if (process.platform === 'linux') {
      const file = path.join(os.homedir(), '.local/share/applications/space-agent.desktop');
      if (!enable) {
        fs.rmSync(file, { force: true });
        return;
      }
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const quote = (s) =>
        '"' +
        s
          .replaceAll('\\', '\\\\')
          .replaceAll('"', '\\"')
          .replaceAll('`', '\\`')
          .replaceAll('$', '\\$')
          .replaceAll('%', '%%') +
        '"';
      fs.writeFileSync(
        file,
        `[Desktop Entry]\nType=Application\nName=Space Agent\nExec=${quote(node)} ${quote(cli)} open %u\nTerminal=true\nMimeType=x-scheme-handler/space-agent;\nNoDisplay=true\n`,
      );
      try {
        execFileSync(
          'xdg-mime',
          ['default', 'space-agent.desktop', 'x-scheme-handler/space-agent'],
          { stdio: 'pipe' },
        );
      } catch {
        console.log('Нет desktop environment: используйте CLI connect.');
      }
    } else throw Error('Неподдерживаемая ОС');
  }
}
export function autostart(enable) {
  const { node, cli } = installed();
  if (process.platform === 'darwin') {
    const file = path.join(os.homedir(), 'Library/LaunchAgents/' + label + '.plist'),
      domain = 'gui/' + process.getuid();
    try {
      execFileSync('launchctl', ['bootout', domain + '/' + label], { stdio: 'pipe' });
    } catch {}
    if (!enable) {
      fs.rmSync(file, { force: true });
      return;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `<?xml version="1.0"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>Label</key><string>${label}</string><key>ProgramArguments</key><array><string>${xml(node)}</string><string>${xml(cli)}</string><string>run</string></array><key>RunAtLoad</key><true/><key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict><key>ThrottleInterval</key><integer>15</integer></dict></plist>`,
    );
    execFileSync('launchctl', ['bootstrap', domain, file], { stdio: 'pipe' });
  } else if (process.platform === 'win32') {
    // User login, not a privileged service. A hidden launcher keeps the console out of the way.
    const vbs = path.join(ROOT, 'start.vbs'),
      command = `"${node}" "${cli}" run`;
    if (enable)
      fs.writeFileSync(
        vbs,
        `CreateObject("WScript.Shell").Run "${command.replaceAll('"', '""')}", 0, False\r\n`,
      );
    ps(
      enable
        ? "$p='HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';if(!(Test-Path $p)){New-Item $p -Force|Out-Null};New-ItemProperty -Path $p -Name 'SeaLabSpaceAgent' -Value ('wscript.exe \"'+$env:SPACE_AGENT_ROOT+'\\start.vbs\"') -Force|Out-Null"
        : "$p='HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';if((Get-ItemProperty -Path $p -Name 'SeaLabSpaceAgent' -ErrorAction SilentlyContinue)){Remove-ItemProperty -Path $p -Name 'SeaLabSpaceAgent'};exit 0",
    );
  } else if (process.platform === 'linux') {
    const file = path.join(os.homedir(), '.config/systemd/user/space-agent.service');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const quote = (s) =>
      '"' + s.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('%', '%%') + '"';
    if (enable) {
      fs.writeFileSync(
        file,
        `[Unit]\nDescription=Space Agent\n[Service]\nExecStart=${quote(node)} ${quote(cli)} run\nRestart=on-failure\nRestartSec=15\n[Install]\nWantedBy=default.target\n`,
      );
      execFileSync('systemctl', ['--user', 'daemon-reload'], { stdio: 'pipe' });
      execFileSync('systemctl', ['--user', 'enable', '--now', 'space-agent.service'], {
        stdio: 'pipe',
      });
    } else if (fs.existsSync(file)) {
      execFileSync('systemctl', ['--user', 'disable', '--now', 'space-agent.service'], {
        stdio: 'pipe',
      });
      fs.rmSync(file, { force: true });
    }
  } else throw Error('Неподдерживаемая ОС');
}
