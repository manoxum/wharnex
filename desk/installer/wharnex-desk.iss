; Inno Setup: empacota dist\win32 num único WharnexDesk-Setup-<versão>.exe (instalação por utilizador, sem administrador)
#ifndef Version
  #define Version "0.0.0.0"
#endif
[Setup]
AppName=Wharnex Desk
AppVersion={#Version}
AppPublisher=manoxum
DefaultDirName={localappdata}\Programs\WharnexDesk
DefaultGroupName=Wharnex Desk
PrivilegesRequired=lowest
OutputDir=..\dist\release
OutputBaseFilename=WharnexDesk-Setup-{#Version}
Compression=lzma2
SolidCompression=yes
[Files]
Source: "..\dist\win32\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{autoprograms}\Wharnex Desk"; Filename: "{app}\wharnex-desk.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\Wharnex Desk"; Filename: "{app}\wharnex-desk.exe"; WorkingDir: "{app}"
[Run]
; Dependências (PostgreSQL, MinIO/Silo), segredos e base de dados: descarregados/gerados e verificados por sha256
Filename: "{app}\wharnex-desk.exe"; Parameters: "--bootstrap"; Flags: runhidden waituntilterminated; StatusMsg: "A preparar dependências e base de dados..."
Filename: "{app}\wharnex-desk.exe"; Description: "Abrir o Wharnex Desk"; Flags: nowait postinstall skipifsilent
[UninstallRun]
Filename: "{app}\wharnex-desk.exe"; Parameters: "--stop"; Flags: runhidden; RunOnceId: "StopServices"
