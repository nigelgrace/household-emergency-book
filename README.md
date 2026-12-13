# UK Household Emergency Book

A **100% free, local, zero-server** browser application that turns any UK postcode (or UK city/town centre) into a print-ready, personalised **A4 PDF emergency handbook** for your household.

Designed to be shared freely with family, friends, and neighbours—just download the folder and double-click `index.html` in any modern web browser. No web server, no installation, no account, and no login required.

## Key Features

- **UK Postcode or City/Town Starting Point:** Enter any UK postcode via `postcodes.io`, or switch to **City or Town** mode to start from the town/city centre.
- **11 Toggleable Information Sections:** Include only what your household needs—First 10 Minutes triage, NHS/Red Cross First Aid, Local Maps & Emergency Directory, 2/5/10-Mile Hazard & Flood Zones, UK Emergency Procedures, Water/Food/Sanitation (with vector filter & rain-tarp diagrams), Warmth & Emergency Radio, Walking & Optional Driving Routes to Loved Ones, 10-Year Local Weather Extremes, Preparedness Checklists, and Printable Fridge Sheet & Wallet Cards.
- **Custom Loved-One Routes:** Add multiple UK postcodes or towns with free-text names (e.g. *"Mum & Dad"*, *"Grandma's House"*), generating motorway-free walking maps, adult/family pace estimates, multi-day stopover stages, and optional driving routes.
- **A4 PDF Book & Cover Studio:**
  - Toggle Cover Page ON/OFF (turning it off hides cover settings without forgetting them).
  - Choose a custom cover title & subtitle, and pick between **None**, **Logo** (with adjustable position & size), or **Full-Page Graphic** (with adjustable semi-transparency for crisp readability).
  - Choose from built-in Swiss vector graphics or upload your own PNG/JPG/SVG.
  - Toggle **Creation Date** (front cover + page footers) and **Page Numbers** (interior pages only—never on the cover).
- **Settings & Privacy:** Light/Dark mode toggle, per-source toggles for every public UK data source (with **Select All**), automatic local saving (`localStorage`), and JSON config Export/Import.

## Running Locally

1. Download or clone this repository.
2. Double-click `index.html` to open it directly in Chrome, Edge, Firefox, or Safari.
3. No web server or build tools are required.

## Public UK Data Sources Used (No Login Required)

- **Postcodes.io** — UK postcode resolution, coordinates, local authority, and NHS region
- **OpenStreetMap Nominatim / Photon** — UK city & town centre geocoding
- **OpenStreetMap Overpass API** — Nearest hospitals, GPs, pharmacies, police/fire stations, water sources, parks, and industrial sites
- **Data.police.uk** — Local UK neighbourhood policing team
- **Open-Meteo** — Local prevailing wind direction and 10-year severe weather archive
- **Environment Agency Flood Monitoring** — Live England flood alerts & gauges (with graceful regional Floodline fallback)
- **OSM / OSRM Routing** — Motorway-free walking routes and optional driving routes
- **OpenStreetMap Map Tiles** — High-DPI embedded maps (with offline vector grid fallback)
- **Bundled UK Reference Data** — ONR licensed UK nuclear sites, regional electricity DNOs (`105`), gas/water/floodlines, BBC emergency radio frequencies, and UK Gov *Prepare* / NHS / British Red Cross offline guidance

## Mandatory First Aid Re-Verification Before Any Rebuild

Before releasing or rebuilding updates to this app, run `scripts/verify-first-aid.ps1` to re-check the live official **NHS.uk** First Aid pages and confirm `FIRST_AID_GUIDES` and `FIRST_AID_METADATA.retrievedDate` in `js/data-uk.js` match current NHS guidance.

## License

MIT License — free to use, share, and adapt.
