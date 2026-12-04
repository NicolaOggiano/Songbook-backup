
$repo = "NicolaOggiano/test"
$interval = 5
$currentRunId = $null
$lastLine = ""

Write-Host "SONGBOOK DEPLOY MONITOR" -ForegroundColor Cyan
Write-Host "Premi CTRL+C per fermare.`n"

while ($true) {
    try {
        $raw = gh run list --repo $repo --limit 1 --json databaseId,status,conclusion 2>$null

        if ($LASTEXITCODE -ne 0 -or -not $raw) {
            $line = "Songbook | Connessione a GitHub non disponibile..."
        }
        else {
            $run = ($raw | ConvertFrom-Json)[0]

            if (-not $run) {
                $line = "Songbook | Nessun deploy trovato"
            }
            else {
                $currentRunId = $run.databaseId

                switch ($run.status) {
                    "queued" {
                        $state = "IN ATTESA"
                    }
                    "in_progress" {
                        $state = "IN PUBBLICAZIONE"
                    }
                    "completed" {
                        if ($run.conclusion -eq "success") {
                            $state = "COMPLETATO - SUCCESSO"
                        }
                        else {
                            $state = "COMPLETATO - $($run.conclusion.ToUpper())"
                        }
                    }
                    default {
                        $state = $run.status
                    }
                }

                $line = "Songbook | Deploy #$currentRunId | $state"
            }
        }
    }
    catch {
        $line = "Songbook | Errore di connessione"
    }

    # Aggiorna la stessa riga, senza aggiungerne altre
    Write-Host "`r$($line.PadRight(90))" -NoNewline

    Start-Sleep -Seconds $interval
}
