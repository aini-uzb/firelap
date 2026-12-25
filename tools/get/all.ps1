# Скачивает всё, чего нет в основной ветке: машины и детали (ветка materials), поверхности, модели природы и небеса Poly Haven, исходники для города.
# Потом собирает из исходников поверхности города в game/assets/tex (577 МБ, в git их нет). Без них игра идёт на прежних простых материалах.
#   powershell -ExecutionPolicy Bypass -File tools\get\all.ps1                   в D:\GameTools
#   powershell -ExecutionPolicy Bypass -File tools\get\all.ps1 -Root E:\Materials   в другую папку
#   -Only models   только машины и детали;   -Only textures   только поверхности и небо;   -Only city   только поверхности города: скачать и собрать
# Можно запускать повторно: готовое не качает.
param([string]$Root = 'D:\GameTools', [string]$Only = '', [string]$Url = 'https://github.com/aini-uzb/firelap.git')
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$repo = Split-Path (Split-Path $PSScriptRoot); New-Item -ItemType Directory -Force $Root | Out-Null; $bad = 0
if ($Only -notin 'textures', 'city') {
  if ((Test-Path "$Root\blink") -and (Test-Path "$Root\blink_parts")) { 'Машины и детали уже на месте' } else {
    'Качаю машины и детали, около 1 ГБ...'
    git -c core.autocrlf=false clone --quiet --depth 1 --single-branch -b materials $Url "$Root\_materials"
    if ($LASTEXITCODE) { 'Машины и детали не скачались'; $bad++ } else {
      'blink', 'blink_parts' | ForEach-Object { if (-not (Test-Path "$Root\$_")) { Move-Item "$Root\_materials\$_" "$Root\$_" } }
      Remove-Item "$Root\_materials" -Recurse -Force -Confirm:$false
      "Машин: $(@(Get-ChildItem "$Root\blink" -Recurse -Filter *.glb).Count), деталей: $(@(Get-ChildItem "$Root\blink_parts" -Recurse -Filter *.glb).Count)"
    }
  }
}
if ($Only -ne 'models') {
  $env:GT_ROOT = $Root; if (-not $env:TEX_SRC) { $env:TEX_SRC = "$Root\texsrc" }
  if ($Only -ne 'city') { 'Качаю Poly Haven, 5,3 ГБ...'; python "$repo\tools\get\ph_get.py" "$repo\tools\polyhaven_pick.json"; if ($LASTEXITCODE) { $bad++ } }
  'Качаю исходники для города...'; python -P "$repo\tools\tex\get.py"; if ($LASTEXITCODE) { $bad++ }
  # готовые поверхности города: какие нужны, сказано в game/texmap.js
  $tex = "$repo\game\assets\tex"; $m = (Get-Content "$repo\game\texmap.js" -Encoding UTF8 | Where-Object { $_ -match '^export' }) -replace '^.*?=\s*' -replace ';\s*$' | ConvertFrom-Json
  $sets = $m.PSObject.Properties.Name # g земля города, w стены, les sea red земля открытых карт
  $need = @(foreach ($q in $sets) { $m.$q.L.k | ForEach-Object { "${_}_2k.bc"; if ($m.$q.size -ge 4096) { "${_}_4k.bc" } }; "${q}_lo.bc", "${q}_c.webp", "${q}_n.webp" }) | Select-Object -Unique
  $no = @($need | Where-Object { -not (Test-Path "$tex\$_") })
  if (-not $no) { "Поверхности города уже собраны: $tex" } elseif ($bad) { 'Поверхности города не собираю: не все исходники скачались' } else {
    "Собираю поверхности города, не хватает файлов: $($no.Count). Всё целиком около 15 минут..."
    if (-not $env:MAXP) { $env:MAXP = [Math]::Max(1, [Math]::Min(3, [int][Math]::Floor((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1MB / 2.5))) }
    $some = @($no | Where-Object { $_ -match '_[24]k\.bc$' } | ForEach-Object { $_.Substring(0, 4) } | Select-Object -Unique)
    if ($some -and $some.Count -lt 25) { python -P "$repo\tools\tex\build.py" ($some -join ',') } # пропала часть слоёв: только их
    if (@($need | Where-Object { -not (Test-Path "$tex\$_") })) { python -P "$repo\tools\tex\build.py" }
    if ($LASTEXITCODE -or @($need | Where-Object { -not (Test-Path "$tex\$_") })) { 'Поверхности города не собрались'; $bad++ }
  }
}
if ($bad) { "Не всё скачалось: ошибок $bad. Запусти ещё раз."; exit 1 } else { "Всё на месте: $Root"; exit 0 }
