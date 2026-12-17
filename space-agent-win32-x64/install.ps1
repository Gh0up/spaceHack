$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'node.exe') (Join-Path $PSScriptRoot 'app\install.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Space Agent installation failed' }
