# Build BroCheck.exe — a single-file Windows executable (Node Single Executable Application).
#
# The exe bundles the Express backend AND the single-file UI (embedded as a SEA asset).
# Copy it to the DATEV workstation; on launch it serves the UI on http://localhost:5179
# and reaches DATEVconnect at localhost (HTTP Basic). DATEV credentials are provided via
# environment variables at runtime — they are NOT baked into the exe.
#
# Usage:  npm run build:exe   (or)   powershell -ExecutionPolicy Bypass -File build.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$fuse = "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2"
$exe = "dist\BroCheck.exe"

Write-Host "==> [1/6] Installing dependencies"
npm install --no-fund --no-audit

Write-Host "==> [2/6] Building single-file SPA (vite-plugin-singlefile)"
npm run build --workspace app
if (-not (Test-Path "app\dist\index.html")) { throw "SPA build missing: app\dist\index.html" }

Write-Host "==> [3/6] Bundling server -> dist\server.cjs (esbuild)"
New-Item -ItemType Directory -Force dist | Out-Null
& "node_modules\.bin\esbuild.cmd" server\src\index.ts `
  --bundle --platform=node --format=cjs --target=node20 `
  --outfile=dist\server.cjs
if (-not (Test-Path "dist\server.cjs")) { throw "Server bundle failed" }

Write-Host "==> [4/6] Generating SEA blob (embeds server + index.html asset)"
node --experimental-sea-config sea-config.json
if (-not (Test-Path "dist\sea-prep.blob")) { throw "SEA blob not generated" }

Write-Host "==> [5/6] Copying Node runtime -> $exe"
Copy-Item (Get-Command node).Source $exe -Force

Write-Host "==> [6/6] Injecting blob with postject"
npx --yes postject $exe NODE_SEA_BLOB dist\sea-prep.blob --sentinel-fuse $fuse

$size = [math]::Round((Get-Item $exe).Length / 1MB, 1)
Write-Host ""
Write-Host "Done -> $exe ($size MB)"
Write-Host "Run it:  `$env:DATEV_BASE_URL='https://localhost:58452/datev/api/dms/v2'; .\$exe"
