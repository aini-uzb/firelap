# Замер скорости вместе с частотой видеокарты: на лёгкой нагрузке она сбрасывает частоту, и миллисекунды кажутся больше настоящих. Те же ключи, что у fps.ps1
param([string]$Arg, [string]$Out, [string]$Size = '1280x720', [string]$Js = 'lite.js', [string]$Root = '', [string]$More = '') # -Root: папка другой копии игры, например до правок: сценарий берётся из неё же
[Console]::OutputEncoding = [Text.Encoding]::UTF8
# владелец играет: видеокарту не трогаем; идут чужие проверки из других папок: ждём, пока закончат (они не видят наших замков)
for ($i = 0; $i -lt 25; $i++) {
  $o = Get-Process PolnyyKrug -ErrorAction SilentlyContinue
  if ($o | Where-Object { $_.Path -like '*\Programs\Polnyy krug\*' }) { 'ВЛАДЕЛЕЦ ИГРАЕТ, замер отменён'; exit 9 }
  if (-not $o) { break }
  Start-Sleep -Seconds 2
}
$chk = if ($Root) { "$Root\check" } else { $PSScriptRoot }
$log = Join-Path $chk "$Out.clk.txt"
$n = Start-Process nvidia-smi -PassThru -WindowStyle Hidden -RedirectStandardOutput $log -ArgumentList '--query-gpu=timestamp,clocks.gr,utilization.gpu', '--format=csv,noheader,nounits', '-lms', '500'
try { & "$chk\fps.ps1" -Arg $Arg -Out $Out -Size $Size -Js $Js -More $More }
finally { if (-not $n.HasExited) { Stop-Process -Id $n.Id } } # только свой процесс, по его номеру
$v = Get-Content $log | ForEach-Object { $p = $_ -split ','; if ($p.Count -ge 3) { [pscustomobject]@{ c = [int]$p[1]; u = [int]$p[2] } } }
$c = $v.c | Sort-Object
if ($c) { "частота видеокарты, МГц: от $($c[0]) до $($c[-1]), середина $($c[[int]($c.Count / 2)]); занята в среднем $([int](($v.u | Measure-Object -Average).Average))%" }
