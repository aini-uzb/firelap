# Запускает независимые части проверки одновременно и ждёт все. Пример:
#   powershell -ExecutionPolicy Bypass -Command "& .\check\all.ps1 -Jobs 'c1|cars.js|0-3;c1','m|menu.js|menu'"
# Часть: имя|скрипт из check|аргументы. Имя вида w@2 запускает часть на карте 2 (0 город, 1 лес, 2 побережье, 3 каньон), результат тогда в w_2. Результат: check\имя.txt, снимки: check\shots
param([string[]]$Jobs, [int]$Max = 3, [int]$Limit = 300, [string]$Size = '1280x720')
# места общие для всех рабочих копий игры на этом компьютере (главная папка, город, машины): проверки не мешают друг другу
$slots = Join-Path $env:TEMP 'firelap'; $null = New-Item -ItemType Directory -Force $slots
$small = (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory -lt 20GB
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path $PSScriptRoot; Set-Location $root
$t = [Diagnostics.Stopwatch]::StartNew(); $run = @()
# общие места на весь компьютер: сколько бы раз ни вызвали скрипт, игр одновременно не больше трёх, а пока открыта другая игра, только одна
function Get-Slot {
  while ($true) {
    # fps.ps1 ждёт всю видеокарту: новые части не начинаем, пока он не закончит, иначе он держит два места и не дождётся третьего
    $f = $false; try { [IO.File]::Open("$slots\fps", 'OpenOrCreate', 'ReadWrite', 'None').Dispose() } catch { $f = $true }
    # пока владелец играет в установленную игру, проверок не больше двух, чтобы у него не проседали кадры
    $own = Get-Process PolnyyKrug -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\Programs\Polnyy krug\*' }
    $n = if ($f) { 0 } elseif (Get-Process cs2 -ErrorAction SilentlyContinue) { 1 } elseif ($own) { [Math]::Min(2, $Max) } else { $Max }
    # 16 ГБ памяти: третье окно только когда памяти свободно с запасом
    if ($n -ge 2 -and $small) { $o = Get-CimInstance Win32_OperatingSystem; $n = if ($o.FreePhysicalMemory -gt 8MB -and -not $own) { 3 } else { 2 } }
    for ($i = 1; $i -le $n; $i++) { try { return [IO.File]::Open("$slots\slot$i", 'OpenOrCreate', 'ReadWrite', 'None') } catch {} }
    Stop-Hung
    foreach ($r in $script:run) { if ($r.s -and $r.p.HasExited) { $r.s.Dispose(); $r.s = $null } }
    Start-Sleep -Milliseconds 200
  }
}
# часть, которая не закончила за $Limit секунд, зависла: закрываем только своё окно, чтобы не держать очередь остальным
function Stop-Hung { foreach ($r in $script:run) { if (-not $r.p.HasExited -and ((Get-Date) - $r.t).TotalSeconds -gt $Limit) { try { $r.p.Kill() } catch {}; $r.hung = $true } } }
foreach ($j in $Jobs) {
  $n, $js, $a = $j -split '\|', 3
  $mp = ''; if ($n -match '^(.+)@(\d+)$') { $n = $Matches[1] + '_' + $Matches[2]; $mp = '--map=' + $Matches[2] } # имя@2: на карте 2
  $s = Get-Slot
  Remove-Item "check\$n.txt" -ErrorAction SilentlyContinue
  $pr = Start-Process windows\PolnyyKrug.exe -PassThru -ArgumentList "--js=check/$js", "--out=$n", "--size=$Size", "--shot=check/shots/$n.png", "`"--args=$a`"", "--check $mp"
  if (Get-Process cs2 -ErrorAction SilentlyContinue) { try { $pr.PriorityClass = 'BelowNormal' } catch {} }
  $run += [pscustomobject]@{ n = $n; p = $pr; s = $s; t = Get-Date; hung = $false }
}
# место освобождается сразу, как закончилась любая часть, а не по очереди
while ($run | Where-Object { -not $_.p.HasExited }) { Stop-Hung; foreach ($r in $run) { if ($r.s -and $r.p.HasExited) { $r.s.Dispose(); $r.s = $null } }; Start-Sleep -Milliseconds 400 }
foreach ($r in $run) { $r.p.WaitForExit(); if ($r.s) { $r.s.Dispose(); $r.s = $null } }
"всего $([int]$t.Elapsed.TotalSeconds) с"
foreach ($r in $run) { "=== $($r.n): код $($r.p.ExitCode)$(if ($r.hung) { " ЗАВИСЛА, закрыта через $Limit с" })"; Get-Content "check\$($r.n).txt" -Encoding UTF8 -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch 'X3595' } }
