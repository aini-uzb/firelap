# Комната несколькими окнами сразу: занимает места и запускает хозяина и гостей вместе (-Who host,g1,g2 втроём). Пример:
#   powershell -ExecutionPolicy Bypass -File check\net.ps1 -Code 7342
param([string]$Code = "$(Get-Random -Minimum 2000 -Maximum 9000)", [string]$Js = 'qa_net.js', [string]$Size = '1280x720', [int]$Limit = 300, [string[]]$Who = @('host', 'guest'), [switch]$Web)
# Сервер связи свой, на этом компьютере (peerserver.mjs, нужен Node.js). С ключом -Web настоящий, через интернет
# места общие для всех рабочих копий игры на этом компьютере (главная папка, город, машины): проверки не мешают друг другу
$slots = Join-Path $env:TEMP 'firelap'; $null = New-Item -ItemType Directory -Force $slots
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Set-Location (Split-Path $PSScriptRoot); $S = @(); if ($Who.Count -eq 1) { $Who = $Who[0] -split ',' }
$node = (Get-Command node -ErrorAction SilentlyContinue).Source; $peer = ''; $srv = $null
if ($node -and -not $Web) { $port = Get-Random -Minimum 9100 -Maximum 9900; $peer = "--peer=$port" }
# 16 ГБ памяти: больше двух окон разом только у комнаты на троих
$max = if ((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory -lt 20GB) { [Math]::Max(2, $Who.Count) } else { [Math]::Max(3, $Who.Count) }
# очередь общая с all.ps1: ждём, пока до нас дойдёт
$null = New-Item -ItemType Directory -Force "$slots\q"; $me = Split-Path (Get-Location) -Leaf; $tk = "$(if ($me -eq 'maps') { '0' } else { '1' })_$((Get-Date).Ticks)_${PID}_$me"; $null = New-Item -ItemType File -Force "$slots\q\$tk"
while ($true) {
  $first = [IO.Directory]::GetFiles("$slots\q") | ForEach-Object { [IO.Path]::GetFileName($_) } | Sort-Object | Select-Object -First 1
  if (-not $first -or $first -eq $tk) { break }
  if ([Diagnostics.Process]::GetProcesses().Id -contains [int]($first -split '_')[2]) { Start-Sleep -Milliseconds 1500 } else { Remove-Item -LiteralPath "$slots\q\$first" -ErrorAction SilentlyContinue }
}
# пока собираем места, новые части не начинаются (как у fps.ps1): иначе держали бы одно место и ждали остальные
$F = $null; while (-not $F) { try { $F = [IO.File]::Open("$slots\fps", 'OpenOrCreate', 'ReadWrite', 'None') } catch { Start-Sleep -Milliseconds 100 } }
$got = @()
while ($S.Count -lt $Who.Count) {
  foreach ($i in 1..$max) { if ($S.Count -lt $Who.Count -and $got -notcontains $i) { try { $S += [IO.File]::Open("$slots\slot$i", 'OpenOrCreate', 'ReadWrite', 'None'); $got += $i } catch {} } }
  Start-Sleep -Milliseconds 100
}
$F.Dispose()
Remove-Item -LiteralPath "$slots\q\$tk" -ErrorAction SilentlyContinue
$P = @()
try {
  $t = Get-Date
  if ($peer) { $srv = Start-Process $node -PassThru -WindowStyle Hidden -ArgumentList 'check/peerserver.mjs', $port }
  foreach ($w in $Who) {
    Remove-Item "check\qn_$w.txt" -ErrorAction SilentlyContinue; Remove-Item -Recurse -Force "$env:TEMP\polnyy-krug-check\qn_$w" -ErrorAction SilentlyContinue
    $P += Start-Process windows\PolnyyKrug.exe -PassThru -ArgumentList "--js=check/$Js", "--out=qn_$w", "--size=$Size", "--shot=check/shots/qn_$w.png", "`"--args=$w;$Code`"", "--check $peer"
  }
  foreach ($p in $P) { while (-not $p.WaitForExit(500)) { if (((Get-Date) - $t).TotalSeconds -gt $Limit) { try { $p.Kill() } catch {}; "ЗАВИСЛО, закрыто через $Limit с" } } }
  foreach ($w in $Who) { "=== $w"; Get-Content "check\qn_$w.txt" -Encoding UTF8 -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch 'X3595' } }
} finally { foreach ($p in $P) { if (-not $p.HasExited) { try { $p.Kill() } catch {} } }; if ($srv) { try { $srv.Kill() } catch {} }; $S | ForEach-Object { $_.Dispose() } }
