# Скачивает всё, чего нет в основной ветке: машины и детали (ветка materials), поверхности, модели природы и небеса Poly Haven, исходники для города.
#   powershell -ExecutionPolicy Bypass -File tools\get\all.ps1                   в D:\GameTools
#   powershell -ExecutionPolicy Bypass -File tools\get\all.ps1 -Root E:\Materials   в другую папку
#   -Only models   только машины и детали;   -Only textures   только поверхности и небо
# Можно запускать повторно: готовое не качает.
param([string]$Root = 'D:\GameTools', [string]$Only = '', [string]$Url = 'https://github.com/aini-uzb/firelap.git')
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$repo = Split-Path (Split-Path $PSScriptRoot); New-Item -ItemType Directory -Force $Root | Out-Null; $bad = 0
if ($Only -ne 'textures') {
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
  'Качаю Poly Haven, 5,3 ГБ...'; python "$repo\tools\get\ph_get.py" "$repo\tools\polyhaven_pick.json"; if ($LASTEXITCODE) { $bad++ }
  'Качаю исходники для города...'; python -P "$repo\tools\tex\get.py"; if ($LASTEXITCODE) { $bad++ }
}
if ($bad) { "Не всё скачалось: ошибок $bad. Запусти ещё раз."; exit 1 } else { "Всё на месте: $Root"; exit 0 }
