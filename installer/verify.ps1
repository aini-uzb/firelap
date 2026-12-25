# Полная проба готового установщика: ставит тихо в отдельную папку, сверяет файлы с последним коммитом, запускает две проверки разом, удаляет.
# Запись Windows и ярлыки настоящей копии владельца сохраняет и возвращает. Пример: powershell -ExecutionPolicy Bypass -File installer\verify.ps1
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$P = Split-Path $PSScriptRoot; Set-Location $P
if (Get-Process PolnyyKrug -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\Programs\Polnyy krug\*' }) { 'владелец играет, пробу не начинаю'; exit 2 }
$B = Join-Path $env:TEMP 'pk-verify-backup'; New-Item -ItemType Directory -Force $B | Out-Null
$id = '{6F0E2B7C-3C0B-4E52-9B0E-5A6D1F7C20A5}_is1'; $rk = "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\$id"; $had = Test-Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$id"
$L = @('FIRELAP', 'Полный круг' | ForEach-Object { Join-Path ([Environment]::GetFolderPath('Programs')) "$_.lnk"; Join-Path ([Environment]::GetFolderPath('Desktop')) "$_.lnk" }); $K = @() # новые ярлыки и ярлыки с прежним названием
if ($had) { reg export $rk "$B\inst.reg" /y | Out-Null }
0..3 | ForEach-Object { $e = Test-Path $L[$_]; $K += $e; if ($e) { Copy-Item $L[$_] "$B\$_.lnk" -Force } }
$exe = Get-ChildItem (Split-Path $P) -Filter 'FIRELAP - установка.exe' | Select-Object -First 1
"установщик: $([int]($exe.Length / 1MB)) МБ, $($exe.LastWriteTime.ToString('HH:mm'))"
$d = Join-Path $env:TEMP 'polnyy-krug-sverka'
$go = Start-Process $exe.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', "/DIR=`"$d`"" -Wait -PassThru
"установка: код $($go.ExitCode)"
$skip = @('game/assets/env.json', 'game/assets/fog.png', 'game/assets/sky.jpg'); $n = 0; $bad = @()
foreach ($x in (git ls-tree -r HEAD game desktop)) {
  $m = $x -split "`t"; $h = ($m[0] -split ' ')[2]; $f = $m[1].Trim('"')
  if ($skip -contains $f) { continue }
  $n++; $q = Join-Path $d $f.Replace('/', '\')
  if (-not (Test-Path -LiteralPath $q)) { $bad += $f; continue }
  if ((git hash-object --path $f -- $q) -ne $h) { $bad += $f }
}
"сверено файлов $n, не совпало $($bad.Count) $($bad | Select-Object -First 5)"
# поверхности карт в git не лежат: сверяем с папкой проекта
$tx = @(Get-ChildItem "$P\game\assets\tex" -File); $tb = @($tx | Where-Object { $z = "$d\game\assets\tex\$($_.Name)"; -not (Test-Path -LiteralPath $z) -or (Get-FileHash -LiteralPath $z).Hash -ne (Get-FileHash -LiteralPath $_.FullName).Hash })
"поверхности карт: $($tx.Count), не совпало $($tb.Count) $($tb | Select-Object -First 5 -ExpandProperty Name)"
New-Item -ItemType Directory -Force "$d\check" | Out-Null; 'type.js', 'check.js', 'qa_lib.js' | ForEach-Object { Copy-Item "$P\check\$_" "$d\check\" -Force }
$g = "$d\windows\PolnyyKrug.exe"
$r = @((Start-Process $g -ArgumentList '--js=check/check.js', '--out=u1', '--args=m0-1', '--shot=check/u1.png' -PassThru), (Start-Process $g -ArgumentList '--js=check/type.js', '--out=u2', '--args=x', '--shot=check/u2.png' -PassThru))
$r | ForEach-Object { $_.WaitForExit(120000) | Out-Null }
'u1', 'u2' | ForEach-Object { $t = Get-Content "$d\check\$_.txt" -Encoding UTF8; "$_ : $($t | Select-Object -Last 1), плохих $(@($t | Where-Object { $_ -match 'ПЛОХО' }).Count)" }
$u = Get-ChildItem $d -Filter 'unins*.exe' | Select-Object -First 1; Start-Process $u.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES' -Wait; Start-Sleep 2
Remove-Item "$d\check" -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue
if ($had) { reg import "$B\inst.reg" 2>$null | Out-Null }
0..3 | ForEach-Object { if ($K[$_]) { Copy-Item "$B\$_.lnk" $L[$_] -Force } }
"копия владельца: запись $(Test-Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$id"), ярлыки $(($L | Where-Object { Test-Path $_ } | Split-Path -Leaf) -join ", ")"
