param([string]$MoshUrl = $env:MOSH_DESKTOP_URL)

$ErrorActionPreference = 'Stop'
$version = '45.6.1'
$architecture = $env:PROCESSOR_ARCHITEW6432
if (!$architecture) { $architecture = $env:PROCESSOR_ARCHITECTURE }
switch ($architecture) {
    'AMD64' {
        $platform = 'win32-x64'
        $sha = 'e7677a96d51a3c6f4eb6b3d9fc68600f50720e31b9d9ce2f5afab1bbe091348d'
    }
    'ARM64' {
        $platform = 'win32-arm64'
        $sha = 'f359c6cd94b73532a42a4d2837994ccf52c45afb59b592dac12279f24476edc9'
    }
    default { throw 'MOSH ERP Desktop requires Windows x64 or ARM64.' }
}

$name = "electron-v$version-$platform"
$runtimeRoot = Join-Path $env:LOCALAPPDATA 'MOSH ERP Desktop\runtime'
$runtime = Join-Path $runtimeRoot $name
$executable = Join-Path $runtime 'electron.exe'
$marker = Join-Path $runtime '.verified'
[void][IO.Directory]::CreateDirectory($runtimeRoot)

$installLock = [Threading.Mutex]::new($false, "Local\MoshDesktopElectron-$version-$platform")
$locked = $false
try {
    try { $locked = $installLock.WaitOne([TimeSpan]::FromMinutes(5)) }
    catch [Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'MOSH ERP Desktop is already preparing its runtime. Try again.' }

    if (!(Test-Path -LiteralPath $executable) -or !(Test-Path -LiteralPath $marker) -or (Get-Content -LiteralPath $marker -Raw).Trim() -ne $sha) {
        $archive = Join-Path $runtimeRoot ($name + '-' + [Guid]::NewGuid().ToString('N') + '.zip')
        try {
            Write-Host 'Preparing MOSH ERP Desktop. The first launch downloads its Windows runtime.'
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/electron/electron/releases/download/v$version/$name.zip" -OutFile $archive
            if ((Get-FileHash -Algorithm SHA256 -LiteralPath $archive).Hash -ne $sha) {
                throw 'The Windows runtime download failed verification.'
            }
            Expand-Archive -LiteralPath $archive -DestinationPath $runtime -Force
            if (!(Test-Path -LiteralPath $executable)) { throw 'The Windows runtime is incomplete.' }
            [IO.File]::WriteAllText($marker, $sha)
        } finally {
            if (Test-Path -LiteralPath $archive) { Remove-Item -LiteralPath $archive }
        }
    }
} finally {
    if ($locked) { $installLock.ReleaseMutex() }
    $installLock.Dispose()
}

if ($MoshUrl) { $env:MOSH_DESKTOP_URL = $MoshUrl }
Start-Process -FilePath $executable -ArgumentList ('"' + $PSScriptRoot + '"')
