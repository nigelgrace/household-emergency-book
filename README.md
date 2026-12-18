# UK Household Emergency Book (v1.1.4)

A **100% free, local, zero-server** browser application that turns any UK postcode (or UK city/town centre) into a print-ready, personalised **A4 or A5 PDF emergency handbook** for your household.

Designed to be shared freely with family, friends, and neighbours—just download the folder and double-click `index.html` in any modern web browser. No web server, no installation, no account, and no login required.

## Key Features

- **UK Postcode or City/Town Starting Point:** Enter any UK postcode via `postcodes.io` (which also automatically resolves your Great Britain Electricity DNO code `10`–`23` via the official NESO Carbon Intensity API, plus an optional Rota block code field with a direct `powercut105.com` link), or switch to **City or Town** mode to start from the town/city centre.
- **13 Toggleable & Reorderable Information Sections:** Include and order only what your household needs (drag-to-reorder)—First 10 Minutes triage, NHS/Red Cross First Aid, Local Maps & Emergency Directory, 2/5/10-Mile Hazard & Flood Zones, UK Emergency Procedures, Water/Food/Sanitation (with technical filter & rain-tarp diagrams), Warmth & Emergency Radio, UK Chief Medical Officers Power Outage Radio Scripts, Walking & Optional Driving Routes to Loved Ones, 10-Year Local Weather Extremes, Preparedness Checklists, Data Sources & Reference URLs, and Printable Fridge Sheet & Wallet Cards.
- **Smart Incremental Refresh & Per-Source Retry:** Toggling sections only fetches the public data sources needed for newly enabled sections without discarding already-loaded results. Failed or timed-out sources (Overpass, Police, Open-Meteo, Flood, or Routes) can be retried individually.
- **Custom Loved-One Routes:** Add and reorder multiple UK postcodes or towns with free-text names (e.g. *"Mum & Dad"*, *"Grandma's House"*), generating motorway-free walking maps, adult/family pace estimates, multi-day stopover stages, and optional driving routes.
- **A4 & A5 PDF Book & Cover Studio:**
  - Choose **A4 portrait** (210 × 297 mm) or **A5 portrait** (148 × 210 mm), **Miles (mi)** or **Kilometres (km)** distance units, **double-sided (duplex) mirrored margins**, **ink-saver monochrome mode**, and **0–2 household notes pages** in **Lined**, **Grid**, or **Blank** styles.
  - Toggle Cover Page ON/OFF (turning it off hides cover settings without forgetting them).
  - Choose a custom cover title & subtitle, and pick between **None**, **Logo** (with adjustable position & size), or **Full-Page Graphic** (with adjustable semi-transparency for crisp readability).
  - Choose from built-in print-ready artwork or upload your own PNG/JPG/SVG (max 2 MB).
  - Toggle **Creation Date**, **Annual Review Reminder** (+12 months), and **Page Numbers** (with optional cover page numbering). App version (`v1.1.4`) is printed in page footers and shown in Settings → About.
- **Settings & Privacy:** Light/Dark mode toggle, strict Content-Security-Policy, dedicated **Privacy & data** modal (accessible from the Builder sidebar, Settings → About, and footer), per-source toggles for every public UK data source (with **Select All**), automatic local saving (`localStorage`), and validated JSON config Export/Import.

## Running Locally

1. Download or clone this repository.
2. Double-click `index.html` to open it directly in Chrome, Edge, Firefox, or Safari.
3. No web server or build tools are required.

## Public UK Data Sources Used (No Login Required)

- **Postcodes.io** — UK postcode resolution, coordinates, local authority, police force area, and NHS region
- **NESO Carbon Intensity API** — Great Britain outward postcode lookup to official Electricity DNO MPAN Distributor ID (`10`–`23`)
- **OpenStreetMap Nominatim / Photon** — UK city & town centre geocoding
- **OpenStreetMap Overpass API** — Nearest hospitals, GPs, pharmacies, police/fire stations, water sources, and industrial sites
- **Data.police.uk** — Local UK neighbourhood policing team (with Postcodes.io Police Force Area fallback)
- **Open-Meteo** — Local prevailing wind direction and 10-year severe weather archive
- **Environment Agency Flood Monitoring** — Live England flood alerts & gauges, plus official regional flood portals for **Scotland (SEPA)**, **Wales (Natural Resources Wales)**, and **Northern Ireland (DfI)**
- **OSM / OSRM Routing** — Motorway-free walking routes and optional driving routes
- **Esri & OpenStreetMap Humanitarian Map Tiles** — High-DPI embedded maps (with offline vector grid fallback)
- **Bundled UK Reference Data** — ONR licensed UK nuclear sites, regional electricity DNOs (`105`), gas/water/floodlines, BBC emergency radio frequencies, UK CMO Power Outage Radio Scripts (OGL v3.0), British Red Cross 72-hour guidance, and UK Gov *Prepare* / NHS First Aid offline guidance

## Mandatory Pre-Update Verification Policy

Whenever planning or releasing an update to this application, run **both** verification scripts first:

1. **Online Data Sources Check:** Run `scripts/verify-data-sources.ps1` to confirm all public UK APIs, map tile servers, and regional flood portals are active and accessible.
2. **NHS First Aid Check:** Run `scripts/verify-first-aid.ps1` to re-check the live official **NHS.uk** First Aid pages and confirm `FIRST_AID_GUIDES` and `FIRST_AID_METADATA.retrievedDate` in `js/data-uk.js` match current NHS guidance.

## License

MIT License — free to use, share, and adapt.
