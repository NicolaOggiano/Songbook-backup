
$repo = "NicolaOggiano/test"
$interval = 5
$currentRunId = $null
$lastStatus = ""

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "       SONGBOOK - DEPLOY MONITOR" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Monitoraggio automatico attivo." -ForegroundColor Green
Write-Host "Controllo ogni $interval secondi."
Write-Host "Premi CTRL+C per fermare il monitor."
Write-Host ""

while ($true) {

    try {
        # Recupera l'esecuzione più recente
        $raw = gh run list --repo $repo --limit 1 --json databaseId,status,conclusion,workflowName,event,headBranch,createdAt 2>$null

        if ($LASTEXITCODE -ne 0 -or -not $raw) {
            throw "Impossibile contattare GitHub"
        }

        $run = $raw | ConvertFrom-Json

        if (-not $run) {
            throw "Nessun deploy trovato"
        }

        # Controlla se è apparso un nuovo deploy
        if ([string]$run.databaseId -ne [string]$currentRunId) {

            $currentRunId = $run.databaseId
            $lastStatus = ""

            Clear-Host

            Write-Host "========================================" -ForegroundColor Cyan
            Write-Host "       SONGBOOK - DEPLOY MONITOR" -ForegroundColor Cyan
            Write-Host "========================================" -ForegroundColor Cyan

            Write-Host ""
            Write-Host "NUOVO DEPLOY RILEVATO!" -ForegroundColor Yellow
            Write-Host "ID: $currentRunId"
            Write-Host "Workflow: $($run.workflowName)"
            Write-Host "Evento: $($run.event)"
            Write-Host "Branch: $($run.headBranch)"
            Write-Host "Avviato: $($run.createdAt)"
            Write-Host ""
        }

        # Aggiorna solo quando cambia lo stato
        if ($run.status -ne $lastStatus) {

            $lastStatus = $run.status

            Write-Host "----------------------------------------"
            Write-Host "Stato: $($run.status)" -ForegroundColor Yellow
            Write-Host "Controllo: $(Get-Date -Format 'HH:mm:ss')"
        }

        # Gestisce il completamento
        if ($run.status -eq "completed") {

            if ($run.conclusion -eq "success") {
                Write-Host ""
                Write-Host "DEPLOY COMPLETATO CON SUCCESSO!" -ForegroundColor Green
                Write-Host "Puoi testare Songbook." -ForegroundColor Green
            }
            else {
                Write-Host ""
                Write-Host "DEPLOY TERMINATO: $($run.conclusion)" -ForegroundColor Red
                Write-Host "Controlla i log su GitHub Actions." -ForegroundColor Red
            }

            Write-Host ""
            Write-Host "In attesa di un nuovo push..." -ForegroundColor Cyan

            # Evita di ripetere il messaggio a ogni controllo
            $lastStatus = "completed"
        }

    }
    catch {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $($_.Exception.Message)" -ForegroundColor DarkYellow
    }

    Start-Sleep -Seconds $interval
}
