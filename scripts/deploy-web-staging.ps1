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
    name=$worker; account_id=$account; main='../.svelte-kit/cloudflare/_worker.js'
    compatibility_date='2026-09-15'; compatibility_flags=@('nodejs_als')
    assets=@{ binding='ASSETS'; directory='../.svelte-kit/cloudflare' }
    d1_databases=@(@{ binding='DB'; database_name=$database; database_id=$dbId; migrations_dir='../migrations' })
    vars=@{ POS_MENU_URL=$origin; STAGING_QRIS_SIM='1' }
    workers_dev=$true; preview_urls=$false
}
[IO.File]::WriteAllText((Join-Path (Get-Location) $configPath), ($config | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
$env:CLOUDFLARE_API_TOKEN = $token
try {
    $videoRoot = '.svelte-kit/cloudflare/videos/hero-scrub'
    $desktop = Join-Path $videoRoot 'desktop.mp4'
    $fallback = Join-Path $videoRoot 'desktop-1080p.mp4'
    if ((Get-Item -LiteralPath $desktop).Length -gt 25MB) {
        if ((Get-Item -LiteralPath $fallback).Length -gt 25MB) { throw 'Desktop fallback exceeds the staging upload limit.' }
        Copy-Item -LiteralPath $fallback -Destination $desktop -Force
    }
    rtk bun run wrangler d1 migrations apply $database --remote --config $configPath
    if ($LASTEXITCODE -ne 0) { throw 'Staging D1 migration failed.' }
    rtk bun run wrangler deploy --config $configPath --keep-vars
    if ($LASTEXITCODE -ne 0) { throw 'Staging Worker deploy failed.' }
    $match.Groups[1].Value | rtk bun run wrangler secret put POS_API_TOKEN --config $configPath
    if ($LASTEXITCODE -ne 0) { throw 'Staging Worker menu token setup failed.' }
    Write-Output "STAGING_URL=https://$worker.$subdomain.workers.dev"
} finally { Remove-Item Env:CLOUDFLARE_API_TOKEN }
