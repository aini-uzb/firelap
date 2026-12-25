@echo off
cd /d "%~dp0"
if not exist "windows\PolnyyKrug.exe" goto bad
start "" "windows\PolnyyKrug.exe" %*
exit /b
:bad
chcp 65001 >nul
echo Сначала распакуй архив целиком: правой кнопкой, "Извлечь все".
pause
