# freecode 简体中文汉化包 一键安装脚本
# 用法:  pwsh -File .\install-zh.ps1 [-InstallDir "D:\Program Files (x86)\freecode"]
# 要求:  Node.js >= 18；已安装 freecode Desktop v0.1.0-rc.2046 (Windows x64)
param(
  [string]$InstallDir = 'D:\Program Files (x86)\freecode'
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$instAsar = Join-Path $InstallDir 'resources\app.asar'
$exe = Join-Path $InstallDir 'freecode.exe'
if (-not (Test-Path $instAsar)) { throw "未找到 $instAsar，请确认 freecode 已安装或通过 -InstallDir 指定安装目录" }
if (-not (Test-Path $exe)) { throw "未找到 $exe" }

# 读取 asar 头部字符串（前 16 字节: [4][pickleSize][payloadSize][strLen]，随后是 headerString）
function Get-AsarHeaderString([string]$p) {
  $fs = [IO.File]::OpenRead($p)
  $b = New-Object byte[] 16; [void]$fs.Read($b, 0, 16)
  $strLen = [BitConverter]::ToUInt32($b, 12)
  $hb = New-Object byte[] $strLen; [void]$fs.Read($hb, 0, $strLen); $fs.Close()
  [Text.Encoding]::UTF8.GetString($hb)
}
function Get-AsarHeaderHash([string]$p) {
  $hb = [Text.Encoding]::UTF8.GetBytes((Get-AsarHeaderString $p))
  $sha = [Security.Cryptography.SHA256]::Create()
  ($sha.ComputeHash($hb) | ForEach-Object { $_.ToString('x2') }) -join ''
}

Get-Process freecode -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 800

$bkDir = Join-Path $root 'backup'
$bk = Join-Path $bkDir 'app.asar.orig'
New-Item -ItemType Directory -Force $bkDir | Out-Null

$curHeader = Get-AsarHeaderString $instAsar
$curIsZh = $curHeader.Contains('zh-hans.js')
if (-not $curIsZh -and -not (Test-Path $bk)) {
  Copy-Item $instAsar $bk -Force
  "已备份原始 app.asar -> $bk"
}
$orig = if ($curIsZh -and (Test-Path $bk)) { $bk } else { $instAsar }

$buildDir = Join-Path $root 'build'
New-Item -ItemType Directory -Force $buildDir | Out-Null
$outAsar = Join-Path $buildDir 'app.zh.asar'
"正在重打包汉化版 app.asar ..."
node (Join-Path $root 'tools\build-asar.mjs') $orig $outAsar (Join-Path $root 'assets')
if ($LASTEXITCODE -ne 0) { throw 'build-asar 失败' }

$oldHash = Get-AsarHeaderHash $instAsar
$newHash = Get-AsarHeaderHash $outAsar
Copy-Item $outAsar $instAsar -Force
"app.asar 已替换 (header hash: $oldHash -> $newHash)"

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
  if ($found.Count -eq 0) { throw '未在 freecode.exe 中找到旧 header 哈希，可能应用版本不匹配' }
  $fs = [IO.File]::Open($exe, 'Open', 'ReadWrite')
  foreach ($o in $found) { $fs.Position = $o; $fs.Write($repl, 0, 64) }
  $fs.Close()
  "已同步 freecode.exe 内嵌哈希 ($($found.Count) 处)"
}
"汉化已应用！启动 $exe 即可。"
