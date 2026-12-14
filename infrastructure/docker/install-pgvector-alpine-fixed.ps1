# ASTRA Phase 08 - Add pgvector to the EXISTING PostgreSQL 18.7 Alpine service.
# Windows PowerShell 5.1 compatible.
# Builds pgvector inside the same PostgreSQL/Alpine base, preserves the named volume,
# takes and verifies a logical DB backup, and permanently updates docker-compose.yml.
# Does NOT run CREATE EXTENSION or change application tables.

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$AstRoot = 'C:\ASTRA'
$ComposeFile = Join-Path $AstRoot 'infrastructure\docker\docker-compose.yml'
$ContainerName = 'astra-postgres'
$Database = 'astra_db'
$DbUser = 'astra'
$ExpectedVolume = 'docker_postgres_data'
$ExpectedMount = '/var/lib/postgresql'
$CurrentImage = 'postgres:18-alpine'
$BaseImage = 'postgres:18.7-alpine3.25'
$PgVectorVersion = '0.8.7'
$CustomImage = "astra-postgres:18.7-alpine3.25-pgvector-$PgVectorVersion"
$Timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$DockerDir = Split-Path -Parent $ComposeFile
$DockerfileName = "Dockerfile.pgvector-phase08-$Timestamp"
$DockerfilePath = Join-Path $DockerDir $DockerfileName
$ComposeBackup = "$ComposeFile.backup-pgvector-$Timestamp"
$BackupDir = Join-Path $AstRoot "backups\pgvector-$Timestamp"
$DumpInContainer = "/tmp/astra_db-before-pgvector-$Timestamp.dump"
$DumpOnHost = Join-Path $BackupDir 'astra_db-before-pgvector.dump'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Invoke-DockerText {
    param([Parameter(Mandatory=$true)][string[]]$DockerArgs)
    $output = & docker @DockerArgs 2>&1
    $code = $LASTEXITCODE
    if ($code -ne 0) {
        throw "Docker command failed (exit $code): docker $($DockerArgs -join ' ')`n$($output -join "`n")"
    }
    return (($output | ForEach-Object { [string]$_ }) -join "`n").Trim()
}

function Invoke-DockerChecked {
    param([Parameter(Mandatory=$true)][string[]]$DockerArgs)
    & docker @DockerArgs
    $code = $LASTEXITCODE
    if ($code -ne 0) {
        throw "Docker command failed (exit $code): docker $($DockerArgs -join ' ')"
    }
}

function Get-ContainerInspect {
    $raw = Invoke-DockerText @('inspect', $ContainerName)
    return ($raw | ConvertFrom-Json)[0]
}

function Get-ContainerVolumeName {
    param($Inspect)
    $mount = @($Inspect.Mounts | Where-Object { $_.Destination -eq $ExpectedMount -and $_.Type -eq 'volume' }) | Select-Object -First 1
    if (-not $mount) { return $null }
    return [string]$mount.Name
}

function Restore-ComposeAndOriginalService {
    param([string]$ProjectName, [string]$BackupPath, [string]$DockerfileToRemove)
    Copy-Item -LiteralPath $BackupPath -Destination $ComposeFile -Force
    if (Test-Path $DockerfileToRemove) { Remove-Item -LiteralPath $DockerfileToRemove -Force }
    Invoke-DockerChecked @('compose', '--project-name', $ProjectName, '-f', $ComposeFile, 'up', '-d', '--no-deps', 'postgres')
}

Write-Host 'ASTRA PHASE 08 - ALPINE PGVECTOR INSTALLER' -ForegroundColor Cyan
Write-Host "Compose file: $ComposeFile"
Write-Host "Container:    $ContainerName"
Write-Host "Base image:   $BaseImage"
Write-Host "pgvector:     $PgVectorVersion"
Write-Host ''

# -------------------- READ-ONLY PREFLIGHT --------------------
if (-not (Test-Path $ComposeFile)) { throw "Compose file not found: $ComposeFile" }
$null = Invoke-DockerText @('info', '--format', '{{.ServerVersion}}')
$initial = Get-ContainerInspect
if ($initial.State.Status -ne 'running' -or $initial.State.Health.Status -ne 'healthy') {
    throw "Container $ContainerName must be running and healthy. Current state: $($initial.State.Status), health: $($initial.State.Health.Status)"
}
if ($initial.Config.Image -ne $CurrentImage) {
    throw "Unexpected current image '$($initial.Config.Image)'. Expected '$CurrentImage'. Nothing changed."
}
$project = [string]$initial.Config.Labels.'com.docker.compose.project'
$service = [string]$initial.Config.Labels.'com.docker.compose.service'
if ([string]::IsNullOrWhiteSpace($project) -or $service -ne 'postgres') {
    throw 'Container is not clearly managed by the expected Compose postgres service. Nothing changed.'
}
$volumeName = Get-ContainerVolumeName $initial
if ($volumeName -ne $ExpectedVolume) {
    throw "Expected named volume '$ExpectedVolume' at '$ExpectedMount'; found '$volumeName'. Nothing changed."
}

$alpine = Invoke-DockerText @('exec', $ContainerName, 'sh', '-c', 'cat /etc/alpine-release')
$pgVersion = Invoke-DockerText @('exec', $ContainerName, 'sh', '-c', 'postgres --version')
$pgConfigVersion = Invoke-DockerText @('exec', $ContainerName, 'sh', '-c', 'pg_config --version')
if ($alpine -ne '3.25.0' -or $pgVersion -notmatch '18\.7' -or $pgConfigVersion -notmatch '18\.7') {
    throw "Unexpected database platform: Alpine='$alpine'; postgres='$pgVersion'; pg_config='$pgConfigVersion'. Nothing changed."
}

$currentExtension = Invoke-DockerText @('exec', $ContainerName, 'psql', '-U', $DbUser, '-d', $Database, '-tAc', "SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector') THEN 'INSTALLED' WHEN EXISTS (SELECT 1 FROM pg_available_extensions WHERE name='vector') THEN 'AVAILABLE_NOT_INSTALLED' ELSE 'NOT_AVAILABLE' END;")
if ($currentExtension -eq 'INSTALLED') {
    Write-Host 'pgvector is already installed in astra_db. No image change is needed.' -ForegroundColor Green
    exit 0
}
if ($currentExtension -ne 'NOT_AVAILABLE') {
    throw "Unexpected current pgvector state '$currentExtension'. Stop for manual review."
}

$originalConfigJson = Invoke-DockerText @('compose', '--project-name', $project, '-f', $ComposeFile, 'config', '--format', 'json')
$originalConfig = $originalConfigJson | ConvertFrom-Json
if (-not $originalConfig.services.postgres) { throw "Compose file has no postgres service. Nothing changed." }
if ($originalConfig.services.postgres.image -ne $CurrentImage) {
    throw "Compose image '$($originalConfig.services.postgres.image)' differs from running image '$CurrentImage'. Nothing changed."
}
$existingBuildProperty = $originalConfig.services.postgres.PSObject.Properties['build']
if ($null -ne $existingBuildProperty -and $null -ne $existingBuildProperty.Value) {
    throw 'The postgres service already has a build configuration. Inspect docker-compose.yml manually; nothing changed.'
}

# -------------------- DATABASE BACKUP --------------------
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
New-Item -ItemType Directory -Force -Path $DockerDir | Out-Null
Write-Host "Creating logical database backup: $DumpOnHost" -ForegroundColor Yellow
Invoke-DockerChecked @('exec', $ContainerName, 'pg_dump', '-U', $DbUser, '-d', $Database, '-Fc', '-f', $DumpInContainer)
Invoke-DockerChecked @('cp', "${ContainerName}:$DumpInContainer", $DumpOnHost)
$backupItem = Get-Item -LiteralPath $DumpOnHost
if ($backupItem.Length -lt 1024) { throw "Database backup is unexpectedly small ($($backupItem.Length) bytes). No container change attempted." }
Invoke-DockerChecked @('exec', $ContainerName, 'pg_restore', '-l', $DumpInContainer)
Invoke-DockerChecked @('exec', $ContainerName, 'rm', '-f', $DumpInContainer)
Write-Host "Database backup verified: $($backupItem.Length) bytes" -ForegroundColor Green

# -------------------- BUILD DEFINITION + COMPOSE PATCH --------------------
$dockerfile = @"
FROM $BaseImage
ARG PGVECTOR_VERSION=$PgVectorVersion
RUN apk add --no-cache ca-certificates \
    && apk add --no-cache --virtual .build-deps build-base git \
    && git clone --depth 1 --branch "v`$`{PGVECTOR_VERSION`}" https://github.com/pgvector/pgvector.git /tmp/pgvector \
    && make -C /tmp/pgvector OPTFLAGS="" \
    && make -C /tmp/pgvector install \
    && test -f "`$(pg_config --sharedir)/extension/vector.control" \
    && test -f "`$(pg_config --pkglibdir)/vector.so" \
    && rm -rf /tmp/pgvector \
    && apk del .build-deps
"@

$composeText = [System.IO.File]::ReadAllText($ComposeFile)
$pattern = '(?m)^(?<indent>[ \t]*)image:[ \t]*["'']?postgres:18-alpine["'']?[ \t]*$'
$imageMatches = [regex]::Matches($composeText, $pattern)
if ($imageMatches.Count -ne 1) {
    throw "Expected exactly one 'image: postgres:18-alpine' line in docker-compose.yml; found $($imageMatches.Count). Database backup exists at $DumpOnHost. No Compose change made."
}
$match = $imageMatches[0]
$indent = $match.Groups['indent'].Value
$lineEnding = if ($composeText.Contains("`r`n")) { "`r`n" } else { "`n" }
$replacement = @(
    ($indent + "image: $CustomImage"),
    ($indent + 'build:'),
    ($indent + '  context: .'),
    ($indent + "  dockerfile: $DockerfileName")
) -join $lineEnding
$newComposeText = $composeText.Substring(0, $match.Index) + $replacement + $composeText.Substring($match.Index + $match.Length)

# Verify the proposed merged Compose model preserves the original Postgres volume declaration.
Copy-Item -LiteralPath $ComposeFile -Destination $ComposeBackup
[System.IO.File]::WriteAllText($DockerfilePath, $dockerfile, $Utf8NoBom)
[System.IO.File]::WriteAllText($ComposeFile, $newComposeText, $Utf8NoBom)
Write-Host "Compose backup: $ComposeBackup" -ForegroundColor Green
Write-Host "Dockerfile:     $DockerfilePath" -ForegroundColor Green

try {
    $updatedConfigJson = Invoke-DockerText @('compose', '--project-name', $project, '-f', $ComposeFile, 'config', '--format', 'json')
    $updatedConfig = $updatedConfigJson | ConvertFrom-Json
    $pgService = $updatedConfig.services.postgres
    if ($pgService.image -ne $CustomImage) { throw 'Updated Compose image did not resolve to the expected custom image.' }
    $updatedBuildProperty = $pgService.PSObject.Properties['build']
    if ($null -eq $updatedBuildProperty -or $null -eq $updatedBuildProperty.Value -or $updatedBuildProperty.Value.dockerfile -ne $DockerfileName) {
        throw 'Updated Compose build definition is missing or incorrect.'
    }
    $oldVolumes = ConvertTo-Json -InputObject @($originalConfig.services.postgres.volumes) -Depth 20 -Compress
    $newVolumes = ConvertTo-Json -InputObject @($pgService.volumes) -Depth 20 -Compress
    if ($oldVolumes -ne $newVolumes) {
        throw 'Postgres volume declarations changed unexpectedly in the merged Compose model.'
    }

    Write-Host "Building $CustomImage ..." -ForegroundColor Cyan
    Invoke-DockerChecked @('compose', '--project-name', $project, '-f', $ComposeFile, 'build', 'postgres')
}
catch {
    $reason = $_.Exception.Message
    Copy-Item -LiteralPath $ComposeBackup -Destination $ComposeFile -Force
    if (Test-Path $DockerfilePath) { Remove-Item -LiteralPath $DockerfilePath -Force }
    throw "Pre-restart build/configuration failed. Compose file restored; existing database container was not stopped. $reason"
}

# -------------------- RECREATE SERVICE WITH SAME NAMED VOLUME --------------------
try {
    Write-Host 'Recreating PostgreSQL with the pgvector-enabled Alpine image...' -ForegroundColor Cyan
    Invoke-DockerChecked @('compose', '--project-name', $project, '-f', $ComposeFile, 'up', '-d', '--no-deps', 'postgres')

    $healthy = $false
    $current = $null
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 2
        try {
            $current = Get-ContainerInspect
            if ($current.State.Status -eq 'running' -and $current.State.Health -and $current.State.Health.Status -eq 'healthy') {
                $healthy = $true
                break
            }
            if ($current.State.Status -eq 'exited' -or $current.State.Status -eq 'dead') { break }
        } catch { }
    }
    if (-not $healthy) { throw 'Custom PostgreSQL container did not become healthy within 120 seconds.' }

    $newVolume = Get-ContainerVolumeName $current
    if ($newVolume -ne $volumeName) { throw "Volume mismatch after restart. Expected '$volumeName', found '$newVolume'." }
    $newPgVersion = Invoke-DockerText @('exec', $ContainerName, 'sh', '-c', 'postgres --version')
    $newAlpine = Invoke-DockerText @('exec', $ContainerName, 'sh', '-c', 'cat /etc/alpine-release')
    if ($newPgVersion -notmatch '18\.7' -or $newAlpine -ne '3.25.0') {
        throw "Post-restart platform mismatch: '$newPgVersion' / Alpine '$newAlpine'."
    }
    if ([string]$current.Config.Image -ne $CustomImage) { throw "Running image '$($current.Config.Image)' is not '$CustomImage'." }

    $filesCheck = Invoke-DockerText @('exec', $ContainerName, 'sh', '-c', 'test -f "$(pg_config --sharedir)/extension/vector.control" && test -f "$(pg_config --pkglibdir)/vector.so" && echo PGVECTOR_FILES_OK')
    if ($filesCheck -notmatch 'PGVECTOR_FILES_OK') { throw 'pgvector extension files were not found in the running image.' }
    $available = Invoke-DockerText @('exec', $ContainerName, 'psql', '-U', $DbUser, '-d', $Database, '-tAc', "SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector') THEN 'INSTALLED' WHEN EXISTS (SELECT 1 FROM pg_available_extensions WHERE name='vector') THEN 'AVAILABLE_NOT_INSTALLED' ELSE 'NOT_AVAILABLE' END;")
    if ($available -ne 'AVAILABLE_NOT_INSTALLED') { throw "Expected pgvector to be available but not yet enabled in astra_db; got '$available'." }

    Write-Host ''
    Write-Host 'PGVECTOR IMAGE INSTALLATION: PASSED' -ForegroundColor Green
    Write-Host "PostgreSQL: $newPgVersion"
    Write-Host "Alpine: $newAlpine"
    Write-Host "Image: $CustomImage"
    Write-Host "Preserved volume: $newVolume -> $ExpectedMount"
    Write-Host 'Extension files: present; astra_db extension: available, not yet enabled.'
    Write-Host "Database backup: $DumpOnHost"
    Write-Host "Persistent Compose file updated: $ComposeFile"
    Write-Host 'No Prisma migration or application table changes were made.'
}
catch {
    $failure = $_.Exception.Message
    Write-Host "Post-recreation verification failed: $failure" -ForegroundColor Red
    Write-Host 'Restoring original Compose file and recreating the original PostgreSQL service...' -ForegroundColor Yellow
    try {
        Restore-ComposeAndOriginalService -ProjectName $project -BackupPath $ComposeBackup -DockerfileToRemove $DockerfilePath
        $restored = Get-ContainerInspect
        $restoredVolume = Get-ContainerVolumeName $restored
        if ($restored.State.Status -ne 'running' -or $restoredVolume -ne $volumeName) {
            throw 'Original service did not return healthy with the original named volume.'
        }
        Write-Host 'Rollback completed. Original Compose definition and named volume are restored.' -ForegroundColor Yellow
    }
    catch {
        Write-Host 'AUTOMATIC ROLLBACK NEEDS MANUAL ATTENTION.' -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Red
        Write-Host "Do not remove any Docker volume. Logical database backup: $DumpOnHost" -ForegroundColor Yellow
    }
    throw $failure
}
