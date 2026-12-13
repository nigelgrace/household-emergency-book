# Mandatory First Aid Verification Script (Run Before Every App Rebuild)
# Fetches live official NHS.uk First Aid pages and reports their latest review dates.

$pages = @(
  @{ Name = "NHS First Aid Hub";   Url = "https://www.nhs.uk/conditions/first-aid/" },
  @{ Name = "CPR";                 Url = "https://www.nhs.uk/conditions/first-aid/cpr/" },
  @{ Name = "Recovery Position";   Url = "https://www.nhs.uk/conditions/first-aid/recovery-position/" },
  @{ Name = "Burns & Scalds";      Url = "https://www.nhs.uk/conditions/burns-and-scalds/treatment/" },
  @{ Name = "Sepsis";              Url = "https://www.nhs.uk/conditions/sepsis/" },
  @{ Name = "Anaphylaxis";         Url = "https://www.nhs.uk/conditions/anaphylaxis/" }
)

Write-Host "Checking live NHS.uk First Aid pages on $(Get-Date -Format 'dd MMMM yyyy')..." -ForegroundColor Cyan
foreach ($p in $pages) {
  try {
    $res = Invoke-WebRequest -Uri $p.Url -TimeoutSec 12 -UseBasicParsing
    $reviewed = if ($res.Content -match 'Page last reviewed:\s*([^<\r\n]+)') { $Matches[1].Trim() } else { "Check page directly" }
    Write-Host ("  [OK] {0,-20} | Last reviewed: {1,-20} | {2}" -f $p.Name, $reviewed, $p.Url) -ForegroundColor Green
  } catch {
    Write-Host ("  [ERR] {0,-19} | {1}" -f $p.Name, $_.Exception.Message) -ForegroundColor Red
  }
}
Write-Host ""
Write-Host "After confirming js/data-uk.js FIRST_AID_GUIDES matches current NHS.uk guidance, update FIRST_AID_METADATA.retrievedDate." -ForegroundColor Yellow
