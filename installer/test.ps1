# Проверяет готовый установщик: ставит тихо в отдельную папку, запускает оттуда проверку игры, удаляет. installer\test.ps1 [папка]
param([string]$Dir = "$env:TEMP\polnyy-krug-ustanovka", [string]$Js = 'check/check.js', [string]$Arg = 'm0-1')
$exe = Get-ChildItem (Join-Path $PSScriptRoot '..\..') -Filter 'FIRELAP - установка.exe' | Select-Object -First 1
$t = Get-Date; $p = Start-Process $exe.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/TASKS=""', "/DIR=`"$Dir`"" -Wait -PassThru
"установка: код $($p.ExitCode), $([int]((Get-Date) - $t).TotalSeconds) с, файлов $((Get-ChildItem $Dir -Recurse -File).Count), МБ $([int]((Get-ChildItem $Dir -Recurse -File | Measure-Object Length -Sum).Sum / 1MB))"
New-Item -ItemType Directory -Force "$Dir\check" | Out-Null; Copy-Item (Join-Path $PSScriptRoot "..\$Js"), (Join-Path $PSScriptRoot '..\check\qa_lib.js') "$Dir\check\" -Force
$p = Start-Process "$Dir\windows\PolnyyKrug.exe" -ArgumentList "--js=$Js", '--out=ust', "--args=$Arg", '--shot=check/ust.png' -Wait -PassThru
"проверка из установленной папки: код $($p.ExitCode)"; Get-Content "$Dir\check\ust.txt" -Encoding UTF8 | Select-Object -First 30
$u = Get-ChildItem $Dir -Filter 'unins*.exe' | Select-Object -First 1; $p = Start-Process $u.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES' -Wait -PassThru; "удаление: код $($p.ExitCode)"
Start-Sleep 3; if (Test-Path $Dir) { "осталось файлов: $((Get-ChildItem $Dir -Recurse -File -ErrorAction SilentlyContinue).Count)"; Remove-Item "$Dir\check" -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue }
