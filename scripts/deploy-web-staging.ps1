param(
    [string]$WebEnvPath = 'D:/Projects/Project Kerja/Zatiaras/zatiarasjuice/.env.local',
    [string]$VaultPath = 'D:/Projects/Project Kerja/Zatiaras/zatiaraspos/.env.cloudflare.local.dpapi'
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$webEnv = $WebEnvPath
$vault = Get-Content -LiteralPath $VaultPath -Raw | ConvertFrom-Json
$token = [Net.NetworkCredential]::new('', (ConvertTo-SecureString -String $vault.tokens.samarinda)).Password
$match = [regex]::Match([IO.File]::ReadAllText($webEnv), '(?m)^POS_API_TOKEN=([a-f0-9]{64})\r?$')
if (-not $match.Success) { throw 'POS staging menu token missing.' }
$api = 'https://api.cloudflare.com/client/v4'
$headers = @{ Authorization = 'Bearer ' + $token }
$accounts = @((Invoke-RestMethod -Uri "$api/accounts" -Headers $headers -TimeoutSec 20).result)
if ($accounts.Count -ne 1) { throw 'Cloudflare account is ambiguous.' }
$account = $accounts[0].id
$root = "$api/accounts/$account"
$worker = 'zatiarasjuice-staging'
$database = 'zatiarasjuice-staging-orders'
$origin = 'https://zatiaraspos-staging.pages.dev'
$subdomain = (Invoke-RestMethod -Uri "$root/workers/subdomain" -Headers $headers -TimeoutSec 20).result.subdomain
if ($subdomain -notmatch '^[a-z0-9-]+$') { throw 'Cloudflare Workers subdomain is missing.' }
$databases = @((Invoke-RestMethod -Uri "$root/d1/database?name=$database" -Headers $headers -TimeoutSec 20).result | Where-Object name -CEQ $database)
if ($databases.Count -gt 1) { throw 'Staging D1 is ambiguous.' }
if ($databases.Count -eq 0) {
    $new = Invoke-RestMethod -Method Post -Uri "$root/d1/database" -Headers $headers -ContentType 'application/json' -Body (@{name=$database} | ConvertTo-Json) -TimeoutSec 25
    if (-not $new.success) { throw 'Failed to create staging D1.' }
    $databases = @($new.result)
}
$dbId = $databases[0].uuid
if ($dbId -notmatch '^[a-f0-9-]{36}$' -or $databases[0].name -cne $database) { throw 'Staging D1 identity mismatch.' }
$configPath = '.wrangler/juice-staging.json'
New-Item -ItemType Directory -Path '.wrangler' -Force | Out-Null
$config = @{
    name=$worker; account_id=$account; main='../worker/order-events.ts'
    durable_objects=@{ bindings=@(@{ name='ORDER_EVENTS'; class_name='OrderEvents' }) }
    migrations=@(@{ tag='order-events-v1'; new_sqlite_classes=@('OrderEvents') })
    triggers=@{ crons=@('0 19 * * *') }
    compatibility_date='2026-09-15'; compatibility_flags=@('nodejs_als')
    assets=@{ binding='ASSETS'; directory='../.svelte-kit/cloudflare' }
    d1_databases=@(@{ binding='DB'; database_name=$database; database_id=$dbId; migrations_dir='../migrations' })
    vars=@{ POS_MENU_URL=$origin; STAGING_QRIS_SIM='1' }
    workers_dev=$true; preview_urls=$false
    observability=@{ enabled=$true; logs=@{ enabled=$true; invocation_logs=$false } }
}
[IO.File]::WriteAllText((Join-Path (Get-Location) $configPath), ($config | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
$env:CLOUDFLARE_API_TOKEN = $token
try {
    try {
        $previous = (Invoke-RestMethod -Uri "$root/workers/scripts/$worker/deployments" -Headers $headers -TimeoutSec 20).result.deployments | Select-Object -First 1
    } catch {
        if ([int]$_.Exception.Response.StatusCode -ne 404) { throw }
        $previous = $null
    }
    $bookmark = (Invoke-RestMethod -Uri "$root/d1/database/$dbId/time_travel/bookmark" -Headers $headers -TimeoutSec 20).result.bookmark
    if (-not $bookmark) { throw 'Staging D1 recovery bookmark unavailable.' }
    Write-Output "Previous staging worker version: $($previous.versions.version_id)"
    Write-Output "Staging D1 recovery bookmark: $bookmark"
    rtk bun run wrangler d1 migrations apply $database --remote --config $configPath
    if ($LASTEXITCODE -ne 0) { throw 'Staging D1 migration failed.' }
    rtk bun run wrangler deploy --config $configPath --keep-vars
    if ($LASTEXITCODE -ne 0) { throw 'Staging Worker deploy failed.' }
    # Token staging dirotasi bersama tiga Worker POS. Isi hanya bila belum ada supaya pasangan itu tidak putus.
    $secrets = @((Invoke-RestMethod -Uri "$root/workers/scripts/$worker/secrets" -Headers $headers -TimeoutSec 20).result)
    if ($secrets.name -cnotcontains 'POS_API_TOKEN') {
        $secret = @{ name='POS_API_TOKEN'; type='secret_text'; text=$match.Groups[1].Value } | ConvertTo-Json -Compress
        $stored = Invoke-RestMethod -Method Put -Uri "$root/workers/scripts/$worker/secrets" -Headers $headers -ContentType 'application/json' -Body $secret -TimeoutSec 20
        if (-not $stored.success) { throw 'Staging Worker menu token setup failed.' }
    }
    Write-Output "STAGING_URL=https://$worker.$subdomain.workers.dev"
} finally { Remove-Item Env:CLOUDFLARE_API_TOKEN }
