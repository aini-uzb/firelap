# Первая загрузка: пустой кеш шейдеров, потом повторная с готовым. Пример:
#   powershell -ExecutionPolicy Bypass -File check\boot.ps1 -Out b1            (одна, ждёт свободную видеокарту)
# Чистит только свою папку сохранения %TEMP%\polnyy-krug-check\имя
param([string]$Out = 'boot', [switch]$Cold)  # -Cold: только первый раз; рядом ложится check\имя.prof.txt, чем занят процессор
Set-Location (Split-Path $PSScriptRoot)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Remove-Item -Recurse -Force "$env:TEMP\polnyy-krug-check\$Out" -ErrorAction SilentlyContinue
"с пустым кешем"; & "$PSScriptRoot\fps.ps1" -Js progs.js -Out $Out -More "--bootprof=$Out" | Where-Object { $_ -notmatch ' × ' }
if (-not $Cold) { "второй раз"; & "$PSScriptRoot\fps.ps1" -Js progs.js -Out $Out -More "--bootprof=$Out" | Where-Object { $_ -notmatch ' × ' } }
