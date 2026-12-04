$repo = "NicolaOggiano/test"

Write-Host "Cerco l'ultimo deploy..."

$runId = gh run list --repo $repo --limit 1 --json databaseId --jq ".[0].databaseId"

if (-not $runId) {
    Write-Host "Nessun deploy trovato."
    Read-Host "Premi Invio per chiudere"
    exit 1
}

Write-Host "Seguo il deploy $runId..."

gh run watch $runId --repo $repo

Read-Host "Premi Invio per chiudere"