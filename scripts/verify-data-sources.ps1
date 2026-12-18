# Mandatory Online Data Sources Verification Script (Run When Planning Any Update)
# Verifies every public UK API, tile server, and statutory flood endpoint is active and reachable.

$overpassBody = "data=" + [uri]::EscapeDataString('[out:json][timeout:8];node(51.454,-0.980,51.456,-0.976)["amenity"="pharmacy"];out 1;')

$checks = @(
  @{ Name = "Postcodes.io";               Url = "https://api.postcodes.io/postcodes/SW1A1AA" },
  @{ Name = "NESO Carbon Intensity DNO";  Url = "https://api.carbonintensity.org.uk/regional/postcode/SW1A" },
  @{ Name = "OSM Nominatim";              Url = "https://nominatim.openstreetmap.org/search?format=json&countrycodes=gb&limit=1&q=Reading,+United+Kingdom" },
  @{ Name = "Photon Komoot";              Url = "https://photon.komoot.io/api/?q=Reading+United+Kingdom&limit=1" },
  @{ Name = "Overpass (overpass-api.de)"; Url = "https://overpass-api.de/api/interpreter"; Method = "POST"; Body = $overpassBody },
  @{ Name = "Overpass (kumi.systems)";    Url = "https://overpass.kumi.systems/api/interpreter"; Method = "POST"; Body = $overpassBody },
  @{ Name = "Overpass (private.coffee)";  Url = "https://overpass.private.coffee/api/interpreter"; Method = "POST"; Body = $overpassBody },
  @{ Name = "Data.police.uk";             Url = "https://data.police.uk/api/locate-neighbourhood?q=51.5010,-0.1416" },
  @{ Name = "Open-Meteo Archive";         Url = "https://archive-api.open-meteo.com/v1/archive?latitude=51.4543&longitude=-0.9781&start_date=2025-01-01&end_date=2025-01-03&daily=temperature_2m_max&timezone=Europe%2FLondon" },
  @{ Name = "EA Flood Monitoring";        Url = "https://environment.data.gov.uk/flood-monitoring/id/floods?lat=51.4543&long=-0.9781&dist=12" },
  @{ Name = "OSRM Foot Routing";          Url = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/-0.9781,51.4543;-0.9681,51.4600?overview=false" },
  @{ Name = "OSRM Car Routing";           Url = "https://routing.openstreetmap.de/routed-car/route/v1/driving/-0.9781,51.4543;-0.9681,51.4600?overview=false" },
  @{ Name = "Esri World Street Tiles";    Url = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/10/341/509" },
  @{ Name = "Esri World Topo Tiles";      Url = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/10/341/509" },
  @{ Name = "OSM Humanitarian Tiles";     Url = "https://a.tile.openstreetmap.fr/hot/10/509/341.png" },
  @{ Name = "SEPA Floodline Scotland";    Url = "https://myfloodline.sepa.scot/" },
  @{ Name = "NRW Flooding Wales";         Url = "https://naturalresources.wales/flooding" },
  @{ Name = "DfI Flooding NI";            Url = "https://www.infrastructure-ni.gov.uk/topics/rivers-and-flooding" },
  @{ Name = "GOV.UK Check Flooding Eng";  Url = "https://check-for-flooding.service.gov.uk/" }
)

$appVersion = "1.1.4"
$dataUkPath = Join-Path $PSScriptRoot "..\js\data-uk.js"
if (Test-Path $dataUkPath) {
  $verMatch = Select-String -Path $dataUkPath -Pattern 'window\.HEB\.VERSION\s*=\s*"([^"]+)"' | Select-Object -First 1
  if ($verMatch) { $appVersion = $verMatch.Matches[0].Groups[1].Value }
}

Write-Host "Checking live online data sources on $(Get-Date -Format 'dd MMMM yyyy') (v$appVersion)..." -ForegroundColor Cyan
$failed = 0
foreach ($c in $checks) {
  try {
    $headers = @{ "User-Agent" = "UKHouseholdEmergencyBook/$appVersion (local verification script)" }
    if ($c.Method -eq "POST") {
      $res = Invoke-WebRequest -Uri $c.Url -Method Post -Body $c.Body -ContentType "application/x-www-form-urlencoded;charset=UTF-8" -Headers $headers -TimeoutSec 12 -UseBasicParsing
    } else {
      $res = Invoke-WebRequest -Uri $c.Url -Headers $headers -TimeoutSec 12 -UseBasicParsing
    }
    $cors = $res.Headers["Access-Control-Allow-Origin"]
    $corsNote = if ($cors) { "CORS: $cors" } else { "CORS: none" }
    Write-Host ("  [OK]  {0,-28} | HTTP {1} | {2}" -f $c.Name, $res.StatusCode, $corsNote) -ForegroundColor Green
  } catch {
    $failed++
    Write-Host ("  [ERR] {0,-28} | {1}" -f $c.Name, $_.Exception.Message) -ForegroundColor Red
  }
}
Write-Host ""
if ($failed -eq 0) {
  Write-Host "All $($checks.Count) online data sources are active and reachable." -ForegroundColor Green
} else {
  Write-Host "$failed of $($checks.Count) data sources reported errors. Review endpoints before releasing." -ForegroundColor Yellow
}
