# Changelog

All notable changes to **UK Household Emergency Book** are documented in this file.

## [1.1.0] - 2026-12-14

### Added
- **Print & PDF Layout Options:**
  - Native **A5 portrait** (148 × 210 mm) paper size option alongside **A4 portrait** (210 × 297 mm), with responsive typography, single-column A5 spreads, and real-size wallet cards.
  - **Double-sided (duplex) margins** toggle mirroring inner/outer binding gutters on odd and even pages.
  - **Ink-saver monochrome mode** rendering accents, cover art, diagrams, and embedded maps in crisp greyscale for B&W home printers.
  - Optional **1 or 2 blank ruled Household Notes pages** appended to the end of the PDF.
  - **Annual Review Reminder** ("Review by" date +12 months) alongside the creation date.
  - App version (`v1.1.0`) displayed in **Settings → About** and in PDF footers.
- **Smart Incremental Section Refresh & Full Retry:**
  - Toggling section switches now only fetches missing data sources/maps required for newly enabled sections instead of rebuilding everything.
  - Extended per-source **Retry** to cover OpenStreetMap Overpass, EA Flood Monitoring, Data.police.uk, Open-Meteo, and Loved-One Routes.
- **Drag-to-Reorder:**
  - Drag-and-drop handles to reorder **Sections** (with a "Reset order" action) and **Loved-one destinations**, reflected across Builder, Preview, Table of Contents, and PDF export.
- **Scotland, Wales & Northern Ireland Flood Portals:**
  - Added verified official flood links and authority details for SEPA (`myfloodline.sepa.scot`), Natural Resources Wales (`naturalresources.wales/flooding`), and DfI Northern Ireland (`infrastructure-ni.gov.uk/topics/rivers-and-flooding`).
- **Pre-Update Data Source Verification Script:**
  - Added `scripts/verify-data-sources.ps1` and documented the standing policy to verify all live online data sources and NHS First Aid pages before every update.

### Changed
- Removed the black vertical binding bar from the left-hand side of the cover page (both live preview and exported PDF).
- Removed `, runs offline in your browser.` from the web page footer.
- Synced `README.md` with all 13 sections and v1.1.0 capabilities.

### Fixed
- **Build log alignment:** Fixed right-hand status text wrapping left-aligned on the `Data.police.uk` row (e.g. `Police Scotland (via Postcodes.io)`).
- **Security (S1–S4):**
  - Strictly validated `customImageDataUrl` and allowlisted `logoPosition`/`graphicMode`/`pageSize` to prevent DOM XSS via crafted JSON config imports; escaped single quotes in `escapeHtml()`.
  - Hardened `deepMerge()` / JSON config import with strict key whitelisting, type coercion, and a 2 MB cap on custom cover uploads.
  - Added a strict `Content-Security-Policy` meta tag in `index.html`.
  - Updated external links to `rel="noopener noreferrer"`.
- **Bugs (B1–B7):**
  - Recomputed `activeSourceObjects` / `activeSourceNames` after retries and incremental refreshes so Section 12 stays accurate.
  - Added Unicode NFD accent normalization in PDF `sanitizeText()` so Welsh and Gaelic place names preserve base Latin letters.
  - Wired up the `isAlert` emphasis flag in PDF `drawEditorialNote()` for active flood alerts, CO warnings, and extreme cold scripts.
  - Included police and fire stations in the Overpass local record count.
  - Fixed Open-Meteo min/max sentinel values and annual average divisor.
  - Surfaced failed loved-one destination geocoding/routing errors in Preview with a Retry button.
  - Ensured the first enabled PDF section always starts on a fresh page after Table of Contents.

## [1.0.0] - 2026-12-13

### Added
- Initial release of the zero-server UK Household Emergency Book with 13 toggleable sections, UK postcode/town lookup, local maps, hazard rings, walking/driving routes to loved ones, Cover & PDF Studio, Light/Dark themes, and local JSON config export/import.
