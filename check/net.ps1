# Комната двумя окнами сразу: занимает два места из трёх и запускает хозяина и гостя вместе (-Who host,g1,g2 втроём). Пример:
#   powershell -ExecutionPolicy Bypass -File check\net.ps1 -Code 7342
param([string]$Code = "$(Get-Random -Minimum 2000 -Maximum 9000)", [string]$Js = 'qa_net.js', [string]$Size = '1280x720', [int]$Limit = 300, [string[]]$Who = @('host', 'guest'))
# места общие для всех рабочих копий игры на этом компьютере (главная папка, город, машины): проверки не мешают друг другу
$slots = Join-Path $env:TEMP 'firelap'; $null = New-Item -ItemType Directory -Force $slots
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Set-Location (Split-Path $PSScriptRoot); $S = @()
# пока собираем места, новые части не начинаются (как у fps.ps1): иначе держали бы одно место и ждали остальные
$F = $null; while (-not $F) { try { $F = [IO.File]::Open("$slots\fps", 'OpenOrCreate', 'ReadWrite', 'None') } catch { Start-Sleep -Milliseconds 100 } }
while ($S.Count -lt $Who.Count) {
  foreach ($i in 1..3) { if ($S.Count -lt $Who.Count) { try { $S += [IO.File]::Open("$slots\slot$i", 'OpenOrCreate', 'ReadWrite', 'None') } catch {} } }
  Start-Sleep -Milliseconds 100
}
$F.Dispose()
try {
  $t = Get-Date; $P = @()
  foreach ($w in $Who) {
    Remove-Item "check\qn_$w.txt" -ErrorAction SilentlyContinue; Remove-Item -Recurse -Force "$env:TEMP\polnyy-krug-check\qn_$w" -ErrorAction SilentlyContinue
    $P += Start-Process windows\PolnyyKrug.exe -PassThru -ArgumentList "--js=check/$Js", "--out=qn_$w", "--size=$Size", "--shot=check/shots/qn_$w.png", "`"--args=$w;$Code`""
  }
  foreach ($p in $P) { while (-not $p.WaitForExit(500)) { if (((Get-Date) - $t).TotalSeconds -gt $Limit) { try { $p.Kill() } catch {} } } }
  foreach ($w in $Who) { "=== $w"; Get-Content "check\qn_$w.txt" -Encoding UTF8 -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch 'X3595' } }
} finally { $S | ForEach-Object { $_.Dispose() } }
