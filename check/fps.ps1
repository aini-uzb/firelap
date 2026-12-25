# Замер скорости: ждёт, пока закончатся другие проверки, и держит видеокарту один. Пример:
#   powershell -ExecutionPolicy Bypass -File check\fps.ps1 -Arg "0123;8;0;0" -Out f1
param([string]$Arg = '0123;8;0;0', [string]$Out = 'fps', [string]$Size = '1920x1080', [string]$Js = 'fps.js', [string]$Exe = 'windows\PolnyyKrug.exe', [string]$More = '')
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Set-Location (Split-Path $PSScriptRoot); $L = @()
while ($true) { try { $L += [IO.File]::Open("$PSScriptRoot\.fps", 'OpenOrCreate', 'ReadWrite', 'None'); break } catch { Start-Sleep -Milliseconds 100 } }
foreach ($i in 1..3) { while ($true) { try { $L += [IO.File]::Open("$PSScriptRoot\.slot$i", 'OpenOrCreate', 'ReadWrite', 'None'); break } catch { Start-Sleep -Milliseconds 300 } } }
try {
  "видеокарта занята другими: $((nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader) 2>$null)"
  $p = Start-Process $Exe -PassThru -ArgumentList "--js=check/$Js", "--out=$Out", '--front', "--size=$Size", "--shot=check/shots/$Out.png", "`"--args=$Arg`"", "--more $More"
  $p.WaitForExit(); "код $($p.ExitCode)"; Get-Content "check\$Out.txt" -Encoding UTF8
} finally { $L | ForEach-Object { $_.Dispose() } }
