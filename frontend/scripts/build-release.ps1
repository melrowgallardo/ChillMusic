# Run from any directory. Keep release inputs outside the development .env.
param([string]$Version, [string]$AndroidHome = "$env:LOCALAPPDATA\Android\Sdk")
$ErrorActionPreference = 'Stop'
$env:ANDROID_HOME = $AndroidHome
if (!$env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Java\jdk-21' }
Push-Location "$PSScriptRoot\.."
try {
    $previous = Get-Content src/android-release.json -Raw | ConvertFrom-Json
    $gradle = (Resolve-Path android/app/build.gradle).Path
    $text = [IO.File]::ReadAllText($gradle)
    if (!$Version) {
        $v = [version]$previous.version
        $Version = "$($v.Major).$($v.Minor).$($v.Build+1)"
    }
    if ($Version -notmatch '^\d+\.\d+\.\d+$' -or [version]$Version -le [version]$previous.version) {
        throw 'Specify a newer stable release version.'
    }
    $code = $previous.versionCode + 1
    $text = $text -replace 'versionCode \d+', "versionCode $code" -replace 'versionName "[^"]+"', "versionName `"$Version`""
    [IO.File]::WriteAllText($gradle, $text)
    node --test tests/platform.test.js tests/updates.test.js
    if ($LASTEXITCODE) { throw 'Frontend tests failed' }
    $env:DATABASE_URL = "sqlite:///./local-data/test-$([guid]::NewGuid()).db"
    Push-Location ../backend
    try {
        .\venv\Scripts\python.exe -m pytest -q --tb=no --disable-warnings
        if ($LASTEXITCODE) { throw 'Backend tests failed' }
    } finally { Pop-Location; Remove-Item Env:DATABASE_URL }
    $stage = "build/release-$Version-$([guid]::NewGuid().ToString('N').Substring(0,8))"
    New-Item -ItemType Directory $stage | Out-Null
    # Include working-tree changes while excluding local credentials and generated assets.
    git ls-files --cached --others --exclude-standard -- android capacitor.config.json package.json | ForEach-Object {
        if ($_ -match '\.(jks|keystore|p12|apk|aab|env)$|google-services.json|local.properties') { throw 'Unexpected private Android input' }
        $to = Join-Path $stage $_
        New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null
        Copy-Item -LiteralPath $_ -Destination $to
    }
    $env:CHILL_STAGE = $stage
    node --input-type=module -e "import {build} from 'vite';const dir=process.env.CHILL_STAGE;await build({envDir:dir,build:{outDir:dir+'/dist'}})"
    if ($LASTEXITCODE) { throw 'Vite failed' }
    Push-Location $stage
    try {
        node ../../node_modules/@capacitor/cli/bin/capacitor sync android
        if ($LASTEXITCODE) { throw 'Capacitor failed' }
        Set-Location android
        .\gradlew.bat :app:assembleRelease --max-workers=2 --console=plain
        if ($LASTEXITCODE) { throw 'Android compilation failed' }
    } finally { Pop-Location }
    & "$PSScriptRoot\sign-android.ps1" -UnsignedApk "$stage/android/app/build/outputs/apk/release/app-release-unsigned.apk"
} finally { Pop-Location }
