; Установщик игры FIRELAP RACING (раньше «Полный круг»; AppId, папка установки и папка сохранений прежние, чтобы прогресс остался). Собрать: "%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" installer\setup.iss
#define Name "FIRELAP"
#define Ver "2.0"
; Поверхностей города и открытых карт в git нет: перед сборкой установщика их собирает tools\get\all.ps1 -Only city
#define Tex(str N) FileExists(SourcePath + "..\game\assets\tex\" + N)
#if !Tex("g_lo.bc") || !Tex("w_lo.bc") || !Tex("w_n.webp") || !Tex("les_lo.bc") || !Tex("sea_lo.bc") || !Tex("red_lo.bc") || !Tex("scat.bc")
  #error Нет game\assets\tex: запусти tools\get\all.ps1 -Only city
#endif
[Setup]
AppId={{6F0E2B7C-3C0B-4E52-9B0E-5A6D1F7C20A5}
AppName={#Name}
AppVersion={#Ver}
AppVerName={#Name} {#Ver}
AppPublisher={#Name}
DefaultDirName={localappdata}\Programs\Polnyy krug
; установка в один клик: запустил файл, полоска дошла до конца, игра открылась
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
DisableWelcomePage=yes
DisableFinishedPage=yes
; Ставится для себя: прав администратора не просит, рядом с игрой можно писать журнал
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\..
OutputBaseFilename=FIRELAP - установка
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\installer\icon.ico
UninstallDisplayName={#Name}
WizardStyle=modern
WizardImageFile=side.bmp
WizardSmallImageFile=small.bmp
Compression=lzma2/max
SolidCompression=yes
LZMAUseSeparateProcess=yes
CloseApplications=yes
CloseApplicationsFilter=PolnyyKrug.exe
[Languages]
Name: "ru"; MessagesFile: "compiler:Languages\Russian.isl"
[Messages]
WelcomeLabel1=FIRELAP RACING
WelcomeLabel2=Гонки с оружием на настоящих суперкарах.%n%nНужна видеокарта и около 1,3 ГБ места. Игра откроется на весь экран.
FinishedHeadingLabel=Готово
[Files]
Source: "..\windows\*"; DestDir: "{app}\windows"; Flags: recursesubdirs ignoreversion
Source: "..\desktop\*"; DestDir: "{app}\desktop"; Flags: recursesubdirs ignoreversion
; эти три файла игра больше не читает
Source: "..\game\*"; DestDir: "{app}\game"; Excludes: "\assets\env.json,\assets\fog.png,\assets\sky.jpg"; Flags: recursesubdirs ignoreversion
Source: "..\docs\credits.md"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "icon.ico"; DestDir: "{app}\installer"; Flags: ignoreversion
[InstallDelete]
; при обновлении старые файлы игры убираем, сохранения лежат отдельно и остаются
Type: filesandordirs; Name: "{app}\game"
; ярлыки с прежним названием
Type: files; Name: "{autoprograms}\Полный круг.lnk"; Check: IsAuto
Type: files; Name: "{autodesktop}\Полный круг.lnk"; Check: IsAuto
[Icons]
Name: "{autoprograms}\{#Name}"; Filename: "{app}\windows\PolnyyKrug.exe"; WorkingDir: "{app}"; IconFilename: "{app}\installer\icon.ico"; Check: IsAuto
Name: "{autodesktop}\{#Name}"; Filename: "{app}\windows\PolnyyKrug.exe"; WorkingDir: "{app}"; IconFilename: "{app}\installer\icon.ico"; Check: IsAuto
[Run]
Filename: "{app}\windows\PolnyyKrug.exe"; WorkingDir: "{app}"; Flags: nowait; Check: IsAuto
[Code]
// Установка в один клик: страниц с вопросами нет, а последнюю, «Всё готово к установке», Windows показывает всегда.
// Поэтому сразу после её появления посылаем кнопке «Установить» обычное нажатие. Прямой вызов OnClick здесь не срабатывает: окно ещё не готово
function IsAuto: Boolean;
begin
  Result := not WizardSilent; // тихая проба (installer\test.ps1) ярлыков не трогает и игру не открывает
end;
procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpReady then
    PostMessage(WizardForm.NextButton.Handle, $BC00 + $0111, 0, 0);
end;
[UninstallDelete]
Type: files; Name: "{app}\log.txt"
