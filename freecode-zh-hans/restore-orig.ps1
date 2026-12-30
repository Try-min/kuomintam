# 还原 freecode 英文原版（恢复备份的 app.asar 并把 exe 内嵌哈希改回）
param([string]$InstallDir = 'D:\Program Files (x86)\freecode')
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$instAsar = Join-Path $InstallDir 'resources\app.asar'
$exe = Join-Path $InstallDir 'freecode.exe'
$bk = Join-Path $root 'backup\app.asar.orig'
if (-not (Test-Path $bk)) { throw "未找到备份 $bk（只有通过 install-zh.ps1 安装过汉化才有备份）" }
Get-Process freecode -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 800
function Get-HeaderHash([string]$p) {
  $fs = [IO.File]::OpenRead($p)
  $b = New-Object byte[] 16; [void]$fs.Read($b, 0, 16)
  $strLen = [BitConverter]::ToUInt32($b, 12)
  $hb = New-Object byte[] $strLen; [void]$fs.Read($hb, 0, $strLen); $fs.Close()
  $sha = [Security.Cryptography.SHA256]::Create()
  ($sha.ComputeHash($hb) | ForEach-Object { $_.ToString('x2') }) -join ''
}
$oldHash = Get-HeaderHash $instAsar
Copy-Item $bk $instAsar -Force
$newHash = Get-HeaderHash $instAsar
"header hash: $oldHash -> $newHash"
if ($newHash -ne $oldHash) {
  $repl = [Text.Encoding]::ASCII.GetBytes($newHash)
  $fs = [IO.File]::OpenRead($exe)
  $chunk = 16MB; $buf = New-Object byte[] $chunk; $pos = 0; $found = @()
  while ($true) {
    $fs.Position = $pos; $r = $fs.Read($buf, 0, $chunk); if ($r -le 0) { break }
    $t = [Text.Encoding]::ASCII.GetString($buf, 0, $r); $k = 0
    while (($k = $t.IndexOf($oldHash, $k)) -ge 0) { $found += [int]($pos + $k); $k += 64 }
    $pos += $r; if ($r -lt $chunk) { break }
  }
  $fs.Close()
  if ($found.Count -eq 0) { throw '未在 freecode.exe 中找到当前哈希' }
  $fs = [IO.File]::Open($exe, 'Open', 'ReadWrite')
  foreach ($o in $found) { $fs.Position = $o; $fs.Write($repl, 0, 64) }
  $fs.Close()
  "已还原 freecode.exe 内嵌哈希 ($($found.Count) 处)"
}
"已还原英文原版。"
