# Собирает движок игры: runtime/windows.zip.001… -> папка windows. Сверяет сумму. Зовёт «Подготовить.bat», можно и напрямую.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $exe = Join-Path $root 'windows\PolnyyKrug.exe'
if (Test-Path $exe) { 'Движок уже на месте.'; exit 0 }
$zip = Join-Path $root 'runtime\windows.zip'; $o = [IO.File]::Create($zip)
try { Get-ChildItem (Join-Path $root 'runtime') -Filter 'windows.zip.0*' | Sort-Object Name | ForEach-Object { $i = [IO.File]::OpenRead($_.FullName); $i.CopyTo($o); $i.Dispose() } } finally { $o.Dispose() }
$want = (Get-Content (Join-Path $root 'runtime\sha256.txt') -TotalCount 1).Trim(); $have = (Get-FileHash $zip -Algorithm SHA256).Hash
if ($have -ne $want) { Remove-Item $zip; 'Файлы скачались не полностью. Скачай папку runtime ещё раз.'; exit 1 }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($zip, (Join-Path $root 'windows')); Remove-Item $zip
if (Test-Path $exe) { 'Готово. Открывай «Играть.bat».'; exit 0 } else { 'Не получилось собрать движок.'; exit 1 }
