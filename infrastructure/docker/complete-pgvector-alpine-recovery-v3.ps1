# ASTRA Phase 08 - Complete staged pgvector installation for PostgreSQL 18 Alpine.
# V3 safely captures Docker stderr and expected non-zero image-inspect results in Windows PowerShell 5.1.
# Windows PowerShell 5.1 compatible.
# Preserves the existing named Docker volume; never runs compose down or volume removal.

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$DockerRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $DockerRoot
$ComposePath = Join-Path $DockerRoot 'docker-compose.yml'
$DockerfileName = 'Dockerfile.pgvector-phase08-20261214-102539'
$DockerfilePath = Join-Path $DockerRoot $DockerfileName
$RollbackComposePath = Join-Path $DockerRoot 'docker-compose.yml.backup-pgvector-20261214-102539'
$ContainerName = 'astra-postgres'
$DatabaseName = 'astra_db'
$DatabaseUser = 'astra'
$ExpectedImage = 'astra-postgres:18.7-alpine3.25-pgvector-0.8.7'
$ExpectedPgvectorVersion = '0.8.7'
$ExpectedVolumeName = 'docker_postgres_data'
$ExpectedVolumeTarget = '/var/lib/postgresql'

function Invoke-CheckedNative {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string[]]$ArgumentList,
        [Parameter(Mandatory = $true)][string]$Description
    )
    Write-Host "`n$Description" -ForegroundColor Cyan

    # Windows PowerShell 5.1 can turn ordinary native stderr (including Docker
    # BuildKit progress) into NativeCommandError records. With global Stop this
    # aborts a successful docker command. Temporarily use Continue, stream both
    # output channels to the console, and trust the native process exit code.
    $previousErrorActionPreference = $ErrorActionPreference
    $nativeExitCode = -1
    try {
        $ErrorActionPreference = 'Continue'
        & $FilePath @ArgumentList 2>&1 | ForEach-Object {
            Write-Host ([string]$_)
        }
        $nativeExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }

    if ($nativeExitCode -ne 0) {
        throw "$Description failed (exit code $nativeExitCode)."
    }
}

function Invoke-CapturedNative {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string[]]$ArgumentList
    )

    # Capture expected non-zero exits (for example, docker image inspect on an
    # image that has not been built yet) without PowerShell 5.1 terminating on
    # stderr records. The caller decides whether that exit code is acceptable.
    $previousErrorActionPreference = $ErrorActionPreference
    $items = @()
    $nativeExitCode = -1
    try {
        $ErrorActionPreference = 'Continue'
        $items = @(& $FilePath @ArgumentList 2>&1)
        $nativeExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }

    $outputText = ($items | ForEach-Object { [string]$_ }) -join [Environment]::NewLine
    return [pscustomobject]@{
        ExitCode = $nativeExitCode
        Output = $outputText
    }
}

function Get-ComposeConfig {
    param([string]$Path)
    $result = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('compose', '-f', $Path, 'config', '--format', 'json')
    if ($result.ExitCode -ne 0) {
        throw "Could not resolve Compose file '$Path': $($result.Output)"
    }
    try { return ($result.Output | ConvertFrom-Json) }
    catch { throw "Compose JSON was invalid for '$Path': $($_.Exception.Message)" }
}

function Get-ContainerInspect {
    $result = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('inspect', $ContainerName)
    if ($result.ExitCode -ne 0) { throw "Could not inspect container '$ContainerName': $($result.Output)" }
    $items = @($result.Output | ConvertFrom-Json)
    if ($items.Count -lt 1) { throw "Container '$ContainerName' was not returned by docker inspect." }
    return $items[0]
}

function Restore-OriginalComposeAndContainer {
    Write-Host "`nATTEMPTING SAFE ROLLBACK TO THE PRE-INSTALL COMPOSE CONFIGURATION" -ForegroundColor Yellow
    Copy-Item -LiteralPath $RollbackComposePath -Destination $ComposePath -Force
    $rollbackResult = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('compose', '-f', $ComposePath, 'up', '-d', '--no-deps', '--force-recreate', '--no-build', 'postgres')
    if ($rollbackResult.Output) { Write-Host $rollbackResult.Output }
    if ($rollbackResult.ExitCode -ne 0) {
        throw "Rollback Compose command failed (exit code $($rollbackResult.ExitCode)). The logical backup is preserved. Do not remove volumes."
    }
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        $healthResult = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('inspect', $ContainerName, '--format', '{{.State.Health.Status}}')
        if ($healthResult.ExitCode -eq 0 -and $healthResult.Output.Trim() -eq 'healthy') {
            $ready = $true
            break
        }
        Start-Sleep -Seconds 2
    }
    if (-not $ready) {
        throw "Rollback container did not become healthy within 120 seconds. The original Compose file was restored; logical backup is preserved. Do not remove volumes."
    }
    Write-Host 'ROLLBACK PASSED: original PostgreSQL image/configuration restored on the existing named volume.' -ForegroundColor Green
}

Write-Host 'ASTRA PHASE 08 - COMPLETE ALPINE PGVECTOR RECOVERY (V3)' -ForegroundColor Cyan
Write-Host "Docker root: $DockerRoot"
Write-Host "Container:   $ContainerName"
Write-Host "Target image: $ExpectedImage"
Write-Host "pgvector:    $ExpectedPgvectorVersion"

# 1. File and staged-configuration preflight.
foreach ($path in @($ComposePath, $DockerfilePath, $RollbackComposePath)) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Required file is missing: $path. Nothing was changed."
    }
}

$dockerfileText = Get-Content -LiteralPath $DockerfilePath -Raw
if ($dockerfileText -notmatch '(?m)^FROM\s+postgres:18\.7-alpine3\.25\s*$' -or
    $dockerfileText -notmatch '(?m)^ARG\s+PGVECTOR_VERSION=0\.8\.7\s*$' -or
    $dockerfileText -notmatch 'make.*install') {
    throw "The staged Dockerfile does not match the expected PostgreSQL 18.7 Alpine / pgvector 0.8.7 build. Nothing was changed."
}

$currentConfig = Get-ComposeConfig -Path $ComposePath
$currentService = $currentConfig.services.postgres
if ($currentService.image -ne $ExpectedImage) {
    throw "Current Compose image is '$($currentService.image)', expected '$ExpectedImage'. Nothing was changed."
}
$buildProperty = $currentService.PSObject.Properties['build']
if (-not $buildProperty) {
    throw "Current Compose service has no build configuration. Nothing was changed."
}
$rollbackConfig = Get-ComposeConfig -Path $RollbackComposePath
$rollbackService = $rollbackConfig.services.postgres
if ($rollbackService.image -ne 'postgres:18-alpine') {
    throw "Rollback Compose backup does not reference the known original postgres:18-alpine image. Nothing was changed."
}
if ($rollbackService.PSObject.Properties['build']) {
    throw 'Rollback Compose backup unexpectedly contains a build property. Nothing was changed.'
}

$currentVolume = @($currentService.volumes | Where-Object { $_.target -eq $ExpectedVolumeTarget }) | Select-Object -First 1
$rollbackVolume = @($rollbackService.volumes | Where-Object { $_.target -eq $ExpectedVolumeTarget }) | Select-Object -First 1
if (-not $currentVolume -or -not $rollbackVolume -or
    $currentVolume.source -ne 'postgres_data' -or
    $rollbackVolume.source -ne 'postgres_data') {
    throw "Current and rollback Compose files must both mount postgres_data at $ExpectedVolumeTarget. Nothing was changed."
}

# 2. Verify the running container and exact persistent volume identity.
$container = Get-ContainerInspect
if ($container.Config.Image -ne 'postgres:18-alpine') {
    throw "Running container uses '$($container.Config.Image)', not the known original postgres:18-alpine image. Nothing was changed."
}
$containerVolume = @($container.Mounts | Where-Object {
    $_.Type -eq 'volume' -and $_.Destination -eq $ExpectedVolumeTarget
}) | Select-Object -First 1
if (-not $containerVolume -or $containerVolume.Name -ne $ExpectedVolumeName) {
    throw "Running container volume did not match '$ExpectedVolumeName' at '$ExpectedVolumeTarget'. Nothing was changed."
}
if ($container.State.Status -ne 'running') {
    throw "Existing PostgreSQL container is not running. Nothing was changed."
}

# Confirm Compose's resolved named volume maps to the actual Docker volume.
$resolvedVolumeName = $null
if ($currentConfig.volumes -and $currentConfig.volumes.postgres_data -and $currentConfig.volumes.postgres_data.name) {
    $resolvedVolumeName = $currentConfig.volumes.postgres_data.name
}
if ($resolvedVolumeName -and $resolvedVolumeName -ne $ExpectedVolumeName) {
    throw "Compose resolves postgres_data to '$resolvedVolumeName', but the running volume is '$ExpectedVolumeName'. Nothing was changed."
}

# Verify rollback volume matches too.
$rollbackResolvedVolumeName = $null
if ($rollbackConfig.volumes -and $rollbackConfig.volumes.postgres_data -and $rollbackConfig.volumes.postgres_data.name) {
    $rollbackResolvedVolumeName = $rollbackConfig.volumes.postgres_data.name
}
if ($rollbackResolvedVolumeName -and $rollbackResolvedVolumeName -ne $ExpectedVolumeName) {
    throw "Rollback Compose resolves postgres_data to '$rollbackResolvedVolumeName', not '$ExpectedVolumeName'. Nothing was changed."
}

Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'pg_isready', '-U', $DatabaseUser, '-d', $DatabaseName) -Description 'Verify current PostgreSQL readiness'
Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('image', 'inspect', 'postgres:18-alpine') -Description 'Verify original rollback image is present locally'

# 3. Build the image without changing the running database container.
# A previous PowerShell 5.1 run may have completed the image build before the
# old wrapper aborted on Docker stderr. Reuse a valid image if it already exists.
$targetImageInspect = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('image', 'inspect', $ExpectedImage, '--format', '{{.Id}}')
if ($targetImageInspect.ExitCode -eq 0 -and -not [string]::IsNullOrWhiteSpace($targetImageInspect.Output)) {
    Write-Host "Target image already exists; skipping rebuild: $($targetImageInspect.Output.Trim())" -ForegroundColor Green
}
else {
    Write-Host 'Target image is not present locally; building it now.' -ForegroundColor Yellow
    Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('compose', '-f', $ComposePath, 'build', 'postgres') -Description 'Build custom PostgreSQL 18.7 Alpine + pgvector image'
}

$verifyCommand = 'set -eu; pg_config --version; test -f "$(pg_config --sharedir)/extension/vector.control"; test -f "$(pg_config --pkglibdir)/vector.so"; grep -q "default_version = ''0.8.7''" "$(pg_config --sharedir)/extension/vector.control"; echo PGVECTOR_FILES_AND_VERSION_OK'
Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('run', '--rm', '--network', 'none', '--entrypoint', 'sh', $ExpectedImage, '-c', $verifyCommand) -Description 'Verify vector extension files and version inside the built image'

# 4. Create a host-side backup before replacing the PostgreSQL container.
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $DockerRoot (Join-Path 'backups' "pgvector-recovery-$timestamp")
New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null
Copy-Item -LiteralPath $ComposePath -Destination (Join-Path $backupRoot 'docker-compose.yml.staged')
Copy-Item -LiteralPath $DockerfilePath -Destination (Join-Path $backupRoot $DockerfileName)
Copy-Item -LiteralPath $RollbackComposePath -Destination (Join-Path $backupRoot 'docker-compose.yml.original-rollback')

$dumpContainerPath = '/tmp/astra_db-pre-pgvector.dump'
$dumpHostPath = Join-Path $backupRoot 'astra_db-pre-pgvector.dump'
Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'pg_dump', '-U', $DatabaseUser, '-d', $DatabaseName, '-Fc', '-f', $dumpContainerPath) -Description 'Create logical backup of astra_db inside the existing container'
Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('cp', "${ContainerName}:$dumpContainerPath", $dumpHostPath) -Description 'Copy logical database backup to host'
$dumpItem = Get-Item -LiteralPath $dumpHostPath
if ($dumpItem.Length -lt 100) {
    throw "Logical database backup is unexpectedly small ($($dumpItem.Length) bytes). Container was not replaced. Backup directory: $backupRoot"
}
Write-Host "Logical database backup verified: $dumpHostPath ($($dumpItem.Length) bytes)" -ForegroundColor Green

# 5. Recreate against the exact same named volume. If startup/extension-file checks fail,
# restore the saved original Compose file and recreate the original image on that volume.
try {
    Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('compose', '-f', $ComposePath, 'up', '-d', '--no-deps', '--force-recreate', '--no-build', 'postgres') -Description 'Recreate PostgreSQL container using custom pgvector image'

    $healthy = $false
    for ($i = 0; $i -lt 60; $i++) {
        $healthResult = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('inspect', $ContainerName, '--format', '{{.State.Health.Status}}')
        if ($healthResult.ExitCode -eq 0 -and $healthResult.Output.Trim() -eq 'healthy') {
            $healthy = $true
            break
        }
        if ($healthResult.ExitCode -eq 0 -and $healthResult.Output.Trim() -eq 'unhealthy') {
            throw 'New PostgreSQL container reported unhealthy status.'
        }
        Start-Sleep -Seconds 2
    }
    if (-not $healthy) { throw 'New PostgreSQL container did not become healthy within 120 seconds.' }

    $newContainer = Get-ContainerInspect
    if ($newContainer.Config.Image -ne $ExpectedImage) {
        throw "Recreated container reports unexpected image '$($newContainer.Config.Image)'."
    }
    $newVolume = @($newContainer.Mounts | Where-Object {
        $_.Type -eq 'volume' -and $_.Destination -eq $ExpectedVolumeTarget
    }) | Select-Object -First 1
    if (-not $newVolume -or $newVolume.Name -ne $ExpectedVolumeName) {
        throw "Recreated container is not using the original '$ExpectedVolumeName' volume."
    }

    Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'pg_isready', '-U', $DatabaseUser, '-d', $DatabaseName) -Description 'Verify PostgreSQL readiness after container recreation'

    $availableVersionResult = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'psql', '-U', $DatabaseUser, '-d', $DatabaseName, '-tAc', "SELECT default_version FROM pg_available_extensions WHERE name='vector';")
    if ($availableVersionResult.ExitCode -ne 0) { throw "Could not query pg_available_extensions: $($availableVersionResult.Output)" }
    $availableVersion = $availableVersionResult.Output.Trim()
    if ($availableVersion -ne $ExpectedPgvectorVersion) {
        throw "PostgreSQL reports pgvector version '$availableVersion', expected '$ExpectedPgvectorVersion'."
    }
}
catch {
    $recreateError = $_.Exception.Message
    Write-Host "Post-recreate verification failed: $recreateError" -ForegroundColor Red
    Restore-OriginalComposeAndContainer
    throw "Custom pgvector container was rolled back to the original image/configuration. Database backup: $dumpHostPath. Cause: $recreateError"
}

# 6. Enable the already verified extension in astra_db. If this DB-level command fails,
# keep the healthy custom image in place and report the error (do not roll back a healthy server).
Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'psql', '-U', $DatabaseUser, '-d', $DatabaseName, '-v', 'ON_ERROR_STOP=1', '-c', 'CREATE EXTENSION IF NOT EXISTS vector;') -Description 'Enable pgvector extension in astra_db'

$extensionVersionResult = Invoke-CapturedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'psql', '-U', $DatabaseUser, '-d', $DatabaseName, '-tAc', "SELECT extversion FROM pg_extension WHERE extname='vector';")
if ($extensionVersionResult.ExitCode -ne 0) { throw "Could not verify installed pgvector extension: $($extensionVersionResult.Output). Custom PostgreSQL image remains running; backup: $dumpHostPath" }
$extensionVersion = $extensionVersionResult.Output.Trim()
if ($extensionVersion -ne $ExpectedPgvectorVersion) {
    throw "Installed extension version '$extensionVersion' does not match '$ExpectedPgvectorVersion'. Custom PostgreSQL image remains running; backup: $dumpHostPath"
}

Invoke-CheckedNative -FilePath 'docker' -ArgumentList @('exec', $ContainerName, 'psql', '-U', $DatabaseUser, '-d', $DatabaseName, '-v', 'ON_ERROR_STOP=1', '-tAc', "SELECT ('[1,2,3]'::vector <-> '[1,2,4]'::vector)::text;") -Description 'Run a small vector distance smoke test'

Write-Host "`nASTRA PGVECTOR INSTALLATION: PASSED" -ForegroundColor Green
Write-Host "PostgreSQL image: $ExpectedImage"
Write-Host "pgvector version: $extensionVersion"
Write-Host "Persistent volume: $($newVolume.Name) -> $($newVolume.Destination)"
Write-Host "Database backup:  $dumpHostPath"
Write-Host 'No Docker volume was deleted or recreated.' -ForegroundColor Green
Write-Host 'No Prisma migration was run.' -ForegroundColor Green
