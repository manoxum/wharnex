$ErrorActionPreference = 'Stop'

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bashCandidates = @()

if ($env:GIT_BASH_PATH) {
    $bashCandidates += $env:GIT_BASH_PATH
}

$gitRoots = @()
foreach ($basePath in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
    if ($basePath) {
        $gitRoots += Join-Path $basePath 'Git'
    }
}

foreach ($gitRoot in $gitRoots) {
    $bashCandidates += Join-Path $gitRoot 'bin\bash.exe'
}

$bashOnPath = Get-Command bash.exe -ErrorAction SilentlyContinue |
    Where-Object { $_.Source -and $_.Source -notlike "$env:SystemRoot\System32\*" } |
    Select-Object -First 1

if ($bashOnPath) {
    $bashCandidates += $bashOnPath.Source
}

$bashPath = $bashCandidates |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } |
    Select-Object -First 1

if (-not $bashPath) {
    [Console]::Error.WriteLine('Git Bash was not found. Install Git for Windows or set GIT_BASH_PATH to bash.exe.')
    exit 127
}

$exitCode = 1
Push-Location -LiteralPath $repositoryRoot
try {
    & $bashPath './bin/promote' @args
    $exitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}

exit $exitCode
