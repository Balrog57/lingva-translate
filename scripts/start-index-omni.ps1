# PowerShell 7. Start only the local API, using an existing Index import.
[CmdletBinding()]
param(
    [string]$ModelDir = 'D:\Modeles-IA\Strata',
    [string]$Template = "$env:LOCALAPPDATA\Strata\launch\q8_0-8k.json",
    [string]$KeyPath = "$HOME\.strata\data\index-local.key",
    [string]$VisionExe = "$env:LOCALAPPDATA\Strata\components\engine\0.1.94-windows-x86_64-cuda-cuda13\strata-vision.exe",
    [switch]$CpuVision,
    [switch]$Check
)
$ErrorActionPreference = 'Stop'
$x = Get-Content -Raw -LiteralPath $Template | ConvertFrom-Json
if ($x.model_name -notmatch 'index-translate-omni-35b' -or $x.exe -ne 'component:strata-engine') {
    throw 'Select the Strata template for Index Translate Omni 35B.'
}
$model = Join-Path $ModelDir 'Index-Translate-omni-35B.Q8_0.gguf'
$projector = Join-Path $ModelDir 'Index-Translate-omni-35B.mmproj-f16.gguf'
$control = "$env:LOCALAPPDATA\Programs\Strata\control"
foreach ($path in @($model, $projector, $VisionExe, $x.tokenizer, "$control\python\python.exe", "$control\strata.py")) {
    if (!(Test-Path -LiteralPath $path)) { throw "Missing $path" }
}
$x.api_key = (Get-Content -LiteralPath $KeyPath -Raw).Trim()
if (!$x.api_key) { throw 'Empty Strata API key' }
$x.host = '127.0.0.1'
$x.port = 18500
$x.mtp = $false
$x.open_browser = $false
$x.custom_source = $model
$x.args = @('--native', $model, '--max-context', '8192', '--prefill', '512', '--kv', 'int8')
$x.args_written = $x.args
$x.args_derived = $x.args
$x.log = "$HOME\.strata\data\lingva-index-engine.log"
$x | Add-Member -Force NoteProperty vision @{
    exe = $VisionExe
    gpu = !$CpuVision
    threads = 8
    elastic = $false
    max_tokens = 2048
    model = $model
    mmproj = $projector
}
if ($Check) { Write-Output "Index Q8_0 + mmproj F16, GPU vision = $(!$CpuVision)"; return }
$config = Join-Path $env:TEMP ("lingva-index-" + [guid]::NewGuid() + ".json")
Push-Location -LiteralPath $control
try {
    $x | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $config -Encoding utf8NoBOM
    .\python\python.exe strata.py serve --profile $config --offline --parallel 1 --host 127.0.0.1 --port 18500
    if ($LASTEXITCODE) { throw "Strata exited with code $LASTEXITCODE" }
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config }
}
