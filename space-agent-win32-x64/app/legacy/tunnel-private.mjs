import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
export function powershellEnvironment(extra = {}) {
  // PowerShell 7 may pass incompatible modules into Windows PowerShell 5.1.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'),
  );
  return { ...env, ...extra };
}
function windowsAcl(file, protect) {
  const command = protect
    ? `$p=$env:SPACE_PRIVATE_PATH;$sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User;$acl=[System.Security.AccessControl.DirectorySecurity]::new();$acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false);$acl.AddAccessRule(([System.Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')));Set-Acl -LiteralPath $p -AclObject $acl`
    : `$acl=Get-Acl -LiteralPath $env:SPACE_PRIVATE_PATH;$sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value;if($acl.GetOwner([System.Security.Principal.SecurityIdentifier]).Value -notin @($sid,'S-1-5-18','S-1-5-32-544')){exit 2};foreach($r in $acl.Access){if($r.AccessControlType -eq 'Allow' -and $r.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value -notin @($sid,'S-1-5-18','S-1-5-32-544')){exit 3}}`;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    env: powershellEnvironment({ SPACE_PRIVATE_PATH: file }),
    stdio: 'pipe',
    timeout: 10000,
  });
}
export function privateDirectory(dir) {
  if (fs.existsSync(dir)) {
    const s = fs.lstatSync(dir);
    if (!s.isDirectory() || s.isSymbolicLink()) throw Error('Private directory required');
  } else fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (process.platform === 'win32') windowsAcl(dir, true);
  else fs.chmodSync(dir, 0o700);
}
export function assertPrivate(file) {
  const s = fs.lstatSync(file);
  if (!s.isFile() || s.isSymbolicLink()) throw Error('Private regular credential file required');
  if (process.platform === 'win32') windowsAcl(file, false);
  else if (s.mode & 0o077) throw Error('Private regular credential file required (0600)');
}
