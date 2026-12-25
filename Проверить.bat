@echo off
cd /d "%~dp0"
chcp 65001 >nul
echo Проверяю игру, это несколько минут. Окно закроется само.
start "" /wait "windows\PolnyyKrug.exe" --check
type "check\result.txt"
pause
