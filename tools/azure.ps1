# PowerShell 7. Preflight by default. Only -Deploy changes Azure resources.
[CmdletBinding()]
param(
    [switch]$Deploy,
    [string]$Location = 'centralus',
    [string]$SubscriptionId,
    [string]$AppName = 'entrelinhas',
    [string]$Group = 'RG-Entrelinhas'
)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$web = Join-Path $project 'web'
$files = @(Get-ChildItem -LiteralPath $web -File -Recurse)
$size = ($files | Measure-Object -Property Length -Sum).Sum
if ($files.Count -gt 15000 -or $size -ge 250000000) { throw 'Free plan capacity exceeded.' }
$config = Get-Content -Raw -LiteralPath (Join-Path $web 'staticwebapp.config.json') | ConvertFrom-Json
if ($config.routes[-1].route -ne '/*' -or $config.responseOverrides.'401') { throw 'The public site must not redirect visitors to login.' }
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'staticwebapp.config.json')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $web 'staticwebapp.config.json')).Hash) { throw 'Rebuild the web export before deploying.' }
foreach($route in $config.routes){
    if (($route.allowedRoles -join ',') -cne 'anonymous') { throw 'Public access required for all site routes.' }
}
foreach ($file in $files) {
    $rel = [IO.Path]::GetRelativePath($web,$file.FullName).Replace('\','/')
    if ($rel -notmatch '^(?:index\.html|preview\.jpg|catalog\.json|staticwebapp\.config\.json|(?:sigil|noise)\.svg|assets/(?:[\w-]+\.(?:css|js|woff2?)|credits\.json)|wiki/[\w-]+\.(?:webp|svg)|audio/[a-f0-9]{24}\.mp3)$') { throw "Unexpected file $rel" }
}
$catalog = Get-Content -Raw -LiteralPath (Join-Path $web 'catalog.json') | ConvertFrom-Json -AsHashtable
$clips = 0
foreach ($scene in $catalog.Values) {
    foreach($line in $scene) {
        if ($line.audio -notmatch '^\./audio/[0-9a-f]{24}\.mp3$' -or ![IO.File]::Exists((Join-Path $web $line.audio))) { throw 'Invalid or missing audio' }
        $clips++
    }
}
if ($clips -eq 0 -or $clips -ne @($files | Where-Object Extension -EQ '.mp3').Count) { throw 'Unexpected number of clips' }
Write-Output "Public site preflight passed. $clips clips, $($files.Count) files, $size bytes."
if (!$Deploy) { return }
if ($SubscriptionId -notmatch '^[a-f0-9-]{36}$' -or $AppName -notmatch '^entrelinhas(-[a-z0-9]+)?$' -or $Group -ne 'RG-Entrelinhas') { throw 'Select the student subscription and a dedicated Entrelinhas resource.' }
$tool = Join-Path $project '../studio/azure-tools/node_modules/.bin/swa.cmd'
if (!(Test-Path -LiteralPath $tool)) { $tool = (Get-Command swa.cmd).Source }
function Invoke-EntrelinhasAz {
    param([string[]]$Arguments)
    $result = & az.cmd @Arguments --subscription $SubscriptionId --only-show-errors -o json
    if ($LASTEXITCODE -ne 0) { throw 'Azure CLI operation failed.' }
    if ($result) { $result | ConvertFrom-Json }
}
$account = Invoke-EntrelinhasAz -Arguments @('account','show')
if ($account.state -ne 'Enabled' -or $account.id -ne $SubscriptionId) { throw 'Subscription unavailable.' }
$exists = Invoke-EntrelinhasAz -Arguments @('group','exists','-n',$Group)
if (!$exists) {
    $null = Invoke-EntrelinhasAz -Arguments @('group','create','-n',$Group,'-l',$Location,'--tags','project=Entrelinhas')
} else {
    $existing = Invoke-EntrelinhasAz -Arguments @('group','show','-n',$Group)
    if ($existing.tags.project -ne 'Entrelinhas') { throw 'Unrecognized existing resource group. Check its ownership before deployment.' }
}
$apps = @(Invoke-EntrelinhasAz -Arguments @('staticwebapp','list','-g',$Group))
$app = $apps | Where-Object Name -EQ $AppName
if (!$app) {
    if ($apps.Count -ne 0) { throw 'Check the existing app in the project group.' }
    $app = Invoke-EntrelinhasAz -Arguments @('staticwebapp','create','-n',$AppName,'-g',$Group,'--sku','Free','--location',$Location,'--tags','project=Entrelinhas')
}
if ($app.sku.name -ne 'Free' -or $app.name -ne $AppName -or $app.tags.project -ne 'Entrelinhas' -or $app.repositoryUrl) { throw 'Target is not the dedicated Free app.' }
$hostName = $app.defaultHostname
if ($hostName -notmatch '^[a-z0-9.-]+\.azurestaticapps\.net$') { throw 'Invalid static site hostname.' }
Write-Output "Target https://$hostName on the Free plan"
$env:SWA_CLI_TELEMETRY_OPTOUT = '1'
$env:SWA_CLI_DEPLOYMENT_TOKEN = (Invoke-EntrelinhasAz -Arguments @('staticwebapp','secrets','list','-g',$Group,'-n',$AppName)).properties.apiKey
if (!$env:SWA_CLI_DEPLOYMENT_TOKEN) { throw 'Deployment credential unavailable.' }
try {
    & $tool deploy $web --swa-config-location $web --env production
    if ($LASTEXITCODE -ne 0) { throw 'Upload failed.' }
} finally { Remove-Item Env:SWA_CLI_DEPLOYMENT_TOKEN -ErrorAction SilentlyContinue }
# Check anonymous requests without following authentication redirects.
$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect=$false
$handler.UseCookies=$false
$client=[System.Net.Http.HttpClient]::new($handler)
try{
    $checks = [ordered]@{
        '/' = 'text/html'
        '/catalog.json' = 'application/json'
        '/preview.jpg' = 'image/jpeg'
        '/wiki/abrams-card.webp' = 'image/webp'
        ('/' + $line.audio.Substring(2)) = 'audio/mpeg'
    }
    foreach ($path in $checks.Keys) {
        $response=$client.GetAsync("https://$hostName$path").GetAwaiter().GetResult()
        try {
            $code=[int]$response.StatusCode
            $mime=$response.Content.Headers.ContentType.MediaType
            if($code -ne 200 -or $mime -ne $checks[$path]) { throw "Unexpected anonymous response for $path (HTTP $code, $mime)." }
            Write-Output "Public $path HTTP $code ($mime)"
        } finally { $response.Dispose() }
    }
} finally { $client.Dispose() }
