<# Instalador do Wharnex Desk para Windows (sem Docker), POR UTILIZADOR (não requer administrador).
   O backend corre como o utilizador (HOME, git, ssh, projetos); dados em %LOCALAPPDATA%\WharnexDesk.
   Copia o pacote, prepara dependências/segredos/base de dados (wharnex-desk.exe --bootstrap) e cria atalhos.
     .\install.ps1                         instala em %LOCALAPPDATA%\Programs\WharnexDesk
     .\install.ps1 -AutoStart              arranca os serviços no início de sessão (atalho em Arranque)
     .\install.ps1 -TrustSigningCert       importa o certificado de assinatura próprio (se o pacote o trouxer) para
                                           CurrentUser\TrustedPublisher; o Windows pede confirmação ao importar para Root
     .\install.ps1 -Uninstall [-Purge]     remove atalhos (com -Purge também a pasta e TODOS os dados)
#>
param(
  [string]$Root = "$env:LOCALAPPDATA\Programs\WharnexDesk",
  [string]$Payload = "$PSScriptRoot\..",
  [switch]$AutoStart, [switch]$TrustSigningCert, [switch]$NoBootstrap, [switch]$Uninstall, [switch]$Purge
)
$ErrorActionPreference = 'Stop'
$data = Join-Path $env:LOCALAPPDATA 'WharnexDesk'
$launcher = Join-Path $Root 'wharnex-desk.exe'
$shell = New-Object -ComObject WScript.Shell
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Wharnex Desk.lnk'
$desk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Wharnex Desk.lnk'
$auto = Join-Path ([Environment]::GetFolderPath('Startup')) 'Wharnex Desk (serviços).lnk'

if ($Uninstall) {
  if (Test-Path $launcher) { & $launcher --stop 2>$null }
  Remove-Item $menu, $desk, $auto -Force -ErrorAction SilentlyContinue
  if ($Purge) { Remove-Item $Root, $data -Recurse -Force -ErrorAction SilentlyContinue; Write-Host "Removidos $Root e $data" }
  else { Write-Host "Mantidos $Root e $data (use -Purge para os apagar)" }
  return
}

$Payload = (Resolve-Path $Payload).Path
if (-not (Test-Path (Join-Path $Payload 'wharnex-desk.exe'))) { throw "Pacote inválido: $Payload\wharnex-desk.exe não existe." }
if (Test-Path $launcher) { & $launcher --stop 2>$null }   # liberta ficheiros em uso numa reinstalação
New-Item -ItemType Directory -Force $Root | Out-Null
if ($Payload -ne (Resolve-Path $Root).Path) { Copy-Item "$Payload\*" $Root -Recurse -Force }

$cer = Join-Path $Root 'config\wharnex-desk-codesign.cer'
if ($TrustSigningCert -and (Test-Path $cer)) {
  $c = New-Object Security.Cryptography.X509Certificates.X509Certificate2 $cer
  foreach ($store in 'TrustedPublisher','Root') {
    $st = New-Object Security.Cryptography.X509Certificates.X509Store $store,'CurrentUser'
    $st.Open('ReadWrite'); $st.Add($c); $st.Close()
  }
  Write-Host "Certificado de assinatura confiável (utilizador atual): $($c.Subject) ($($c.Thumbprint))"
}

if (-not $NoBootstrap) {
  Write-Host 'A preparar dependências, segredos e base de dados (pode descarregar ~80 MB)…'
  $env:WHARNEX_DESK_ROOT = $Root
  & $launcher --bootstrap
  if ($LASTEXITCODE -ne 0) { throw "Preparação falhou (código $LASTEXITCODE); veja $data\logs\launcher.log" }
}

foreach ($l in @($menu, $desk)) {
  $s = $shell.CreateShortcut($l); $s.TargetPath = $launcher; $s.WorkingDirectory = $Root; $s.Description = 'Wharnex Desk'; $s.Save()
}
if ($AutoStart) {
  $s = $shell.CreateShortcut($auto); $s.TargetPath = $launcher; $s.Arguments = '--services'; $s.WorkingDirectory = $Root; $s.WindowStyle = 7; $s.Save()
}
Write-Host "Wharnex Desk instalado em $Root. Abra-o pelo atalho."
