# Changelog

All notable changes to **UK Household Emergency Book** are documented in this file.

## [1.1.4] - 2026-12-18

### Added
- **Graphic Opacity Reset Control:** Added a **Reset (18%)** button beside the **Graphic opacity** slider on the **Cover & PDF** tab (automatically disabled when already at the 18% default).

### Changed
- **Privacy & Data Modal:** Removed the duplicate **Close** button from the top-right header of the **Privacy and data** dialog, leaving **Done** in the footer (along with backdrop click and `Esc`).
- **Live Cover Preview & Notice Parity:** Aligned cover quick-jump cards (open top/bottom rules, dark ink page labels, matching wording) and footer version stamp (`v1.1.4`) with the exported PDF, and removed vertical left accent bars from web `.notice` callouts to match the cleaner PDF callout style.
- **Copy Hygiene:** Updated Settings → Appearance copy to reflect **A4 or A5** paper and aligned the Builder intro line with the Privacy modal.
- **Overpass Mirror Cancellation:** Aborts slower Overpass mirror requests as soon as the fastest mirror responds, reducing unnecessary bandwidth and load on public OSM mirrors.
- **Dynamic Verification Script Version:** `scripts/verify-data-sources.ps1` now reads `window.HEB.VERSION` from `js/data-uk.js` for its `User-Agent` header instead of hardcoding a version string.
- Refreshed `FIRST_AID_METADATA.retrievedDate` to `18 December 2026` after re-verifying live NHS.uk First Aid pages and public UK data sources.
- Bumped app version to `v1.1.4`.

### Fixed
- **Environment Agency Flood Radius Text:** Fixed the flood monitoring summary to report the actual `10 km` / `6.2 miles` API query radius dynamically according to the user's selected **Miles / Kilometres** unit in both Preview and exported PDFs.

## [1.1.3] - 2026-12-16

### Added
- **Distance Units Option (Miles / Kilometres):**
  - Added a **Distance units** selector (**Miles (mi)** / **Kilometres (km)**) on the **Cover & PDF** tab, persisted in `localStorage` and validated on JSON config import.
  - Updates local service distances, hazard ring maps (`2 / 5 / 10 mi` or `2 / 5 / 10 km`), map scale bars, nuclear/industrial/water/flood station distances, walking & driving routes (including pace labels, stopover stages, and waypoints), wind speeds (`mph` / `km/h`), and the Fridge Quick-Reference Sheet across both Preview and exported A4/A5 PDFs.
- **Household Notes Page Style Option:**
  - When **1 page** or **2 pages** of household notes are enabled on the **Cover & PDF** tab, users can now choose between **Lined**, **Grid** (5 mm squared), and **Blank** page styles, persisted in `localStorage` and validated on JSON config import.

### Changed
- **Sans-Serif PDF Titles:**
  - Switched all exported A4/A5 PDF titles (cover title, Table of Contents heading, chapter openers, and section subheadings) from serif (`Times`) to sans-serif (`Helvetica` bold) to match the live cover preview.
- **Cleaner PDF Section & Callout Layout:**
  - Removed the short red horizontal accent bar above the cover title and every chapter/section title.
  - Removed the vertical black and red/monochrome left side bars from callout and alert blocks (including *How to use this handbook* and *IMPORTANT: Keeping warm without heating*), aligning their text flush-left while preserving bold crimson `IMPORTANT:` alert headings.
- Bumped app version to `v1.1.3`.

## [1.1.2] - 2026-12-15

### Added
- **Privacy & Data Modal:**
  - Added a plain-English **Privacy and data** modal (`<dialog>`) explaining what stays strictly on-device (`localStorage`, names, rota codes, cover images, PDF), what is queried from public UK/mapping APIs, how to minimise sharing, and the difference between hosted online use and local `index.html` use.
  - Accessible from the **Builder** consent note, **Settings → About**, and the page footer, with a shortcut to **Manage data sources in Settings**.
- **Logo Size Reset Control:**
  - Added a **Reset (34 mm)** button beside the **Logo size** slider on the **Cover & PDF** tab (automatically disabled when already at the 34 mm default).

### Changed
- **Bottom Centre Cover Logo Position:**
  - Replaced the mid-page **Centre** logo position with **Bottom centre** (`bottom-center`) across the Cover & PDF UI, live cover preview, and A4/A5 PDF export for consistency with **Top centre**, with automatic migration for any previously saved `"center"` configs.
- **Tighter Top-Logo Spacing:**
  - Halved the vertical gap between top-positioned cover logos and the cover title in both the live preview and exported A4/A5 PDFs.
- Bumped app version to `v1.1.2`.

## [1.1.1] - 2026-12-14

### Added
- **Automatic GB Electricity DNO Code Lookup:**
  - When a Great Britain home postcode is entered, the app queries the official **NESO Carbon Intensity API** (`api.carbonintensity.org.uk`, CORS-enabled, no key required) to resolve the household's 2-digit MPAN DNO code (`10`–`23`), with per-source Settings toggle, incremental refresh, Retry support, and clean Northern Ireland (`BT`) handling.
- **Optional Rota Block Code Input:**
  - Added an optional **Rota block code** field in the Builder's **Starting location** card with a direct link to `powercut105.com` so users can check and enter their block letter (`A`–`U`).
- **Utility Codes in Preview & PDF:**
  - Appended `Your code is: **XX**. *Double-check this using your electricity bill.*` (bold code, italic verification note) to the **Where to find it** column in **Key household utility codes** in both Preview and exported PDFs (extending PDF `drawTable()` to support inline bold and italic segments).
  - Pre-filled the DNO code and Rota block code rows in the PDF's **Household meeting plan, utility shut-offs, and account codes** table with `(Verify using your electricity bill)`.

### Changed
- Added `(drag to reorder)` to the **Sections to include** heading on the Builder screen.
- Added the NESO Carbon Intensity DNO endpoint to `scripts/verify-data-sources.ps1` and the `index.html` Content-Security-Policy `connect-src` allowlist.
- Bumped app version to `v1.1.1`.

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
