param(
    [Parameter(Mandatory)][string]$UnsignedApk,
    [string]$OutputDirectory = "$PSScriptRoot\..\build\releases",
    [string]$SigningDirectory = "$env:LOCALAPPDATA\ChillMusic\Signing",
    [string]$Sdk = "$env:LOCALAPPDATA\Android\Sdk"
)
$ErrorActionPreference = 'Stop'
$tools = Join-Path $Sdk 'build-tools\36.0.0'
$key = Join-Path $SigningDirectory 'android.p12'
$password = Get-Content (Join-Path $SigningDirectory 'password.dpapi') | ConvertTo-SecureString
$apk = (Resolve-Path -LiteralPath $UnsignedApk).Path
$info = & "$tools\aapt.exe" dump badging $apk
if ($LASTEXITCODE -or $info[0] -cnotmatch "^package: name='com\.chillmusic\.app'.*?\sversionName='([0-9.]+)'") {
    throw 'Unexpected Android package or version.'
}
$version = $Matches[1]
if (-not ($info -contains "sdkVersion:'24'")) { throw 'Review minimum Android version before publishing.' }
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$target = Join-Path $OutputDirectory "ChillMusic-$version.apk"
if (Test-Path $target) { throw 'Release already exists. Use a different output directory or increment the version.' }
& "$tools\zipalign.exe" -c -P 16 4 $apk
if ($LASTEXITCODE) { throw 'APK alignment failed.' }
try {
    $env:CHILL_SIGN = [Net.NetworkCredential]::new('', $password).Password
    & "$tools\apksigner.bat" sign --ks $key --ks-key-alias chillmusic --ks-pass env:CHILL_SIGN --out $target $apk
    if ($LASTEXITCODE) { throw 'Signing failed.' }
} finally {
    $env:CHILL_SIGN = $null
}
& "$tools\apksigner.bat" verify --verbose --print-certs $target
if ($LASTEXITCODE) { throw 'Signature validation failed.' }
$digest = (Get-FileHash $target -Algorithm SHA256).Hash.ToLowerInvariant()
$metadata = [ordered]@{ version = $version; minimumAndroid = '7.0'; bytes = (Get-Item $target).Length; sha256 = $digest }
$metadata | ConvertTo-Json | Set-Content -Encoding ASCII (Join-Path $OutputDirectory 'metadata.json')
$metadata
