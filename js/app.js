/* ==========================================================================
   Main Application Controller — UK Emergency Book
   Zero-server local web app · Clean Editorial Utility
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  let config = window.HEB.STATE.loadConfig();
  let guideData = null;
  let guideDirty = false;
  let isGenerating = false;
  let lastLogMap = {};
  let dragState = { kind: null, id: null };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getOrderedSections() {
    const map = new Map(window.HEB.DATA.SECTIONS.map((s) => [s.id, s]));
    const order = Array.isArray(config.sectionOrder) && config.sectionOrder.length
      ? config.sectionOrder
      : window.HEB.DATA.SECTIONS.map((s) => s.id);
    const ordered = [];
    for (const id of order) {
      if (map.has(id)) ordered.push(map.get(id));
    }
    for (const s of window.HEB.DATA.SECTIONS) {
      if (!ordered.includes(s)) ordered.push(s);
    }
    return ordered;
  }

  function countOverpassRecords(res) {
    if (!res) return 0;
    return (
      (res.hospitals ? res.hospitals.length : 0) +
      (res.gps ? res.gps.length : 0) +
      (res.pharmacies ? res.pharmacies.length : 0) +
      (res.policeStations ? res.policeStations.length : 0) +
      (res.fireStations ? res.fireStations.length : 0) +
      (res.waterSources ? res.waterSources.length : 0) +
      (res.hazards ? res.hazards.length : 0)
    );
  }

  function syncActiveSources(g) {
    if (!g) return;
    const src = config.dataSources;
    const ids = [];
    if (g.home) ids.push(g.home.source === "Postcodes.io" ? "postcodesIo" : "nominatim");
    if ((config.sections.localDirectory || config.sections.extras) && g.dnoLookup && g.dnoLookup.code && src.nesoDno) ids.push("nesoDno");
    if (g.regional && src.ukUtilities) ids.push("ukUtilities");
    const needsOverpass = config.sections.localDirectory || config.sections.hazards || config.sections.waterFood || config.sections.extras;
    if (needsOverpass && g.overpass && src.overpass) ids.push("overpass");
    if (config.sections.localDirectory && g.police && src.policeUk) ids.push("policeUk");
    if ((config.sections.hazards || config.sections.weather) && g.weather && src.openMeteo) ids.push("openMeteo");
    if (config.sections.hazards && g.flood && g.flood.status === "live" && src.eaFlood) ids.push("eaFlood");
    if (config.sections.hazards && g.nuclearSites && g.nuclearSites.length && src.onrNuclear) ids.push("onrNuclear");
    if (config.sections.routes && g.routes && g.routes.length && src.osrmRouting) ids.push("osrmRouting");
    if ((config.sections.localDirectory || config.sections.hazards || (config.sections.routes && g.routes && g.routes.length)) && src.mapTiles) {
      ids.push("mapTiles");
    }
    if (src.ukGuidance) ids.push("ukGuidance");
    if (src.redCross72h && config.sections.checklists) ids.push("redCross72h");
    if (src.ukCmoScripts && config.sections.cmoScripts) ids.push("ukCmoScripts");

    const uniqueIds = Array.from(new Set(ids));
    g.activeSourceIds = uniqueIds;
    g.activeSourceObjects = window.HEB.DATA.DATA_SOURCES.filter((ds) => uniqueIds.includes(ds.id));
    g.activeSourceNames = g.activeSourceObjects.map((d) => d.name);
  }

  function persist(markDirty) {
    const saved = window.HEB.STATE.saveConfig(config);
    if (!saved) {
      console.warn("Could not save config to localStorage (storage quota may be full).");
    }
    if (markDirty && guideData) {
      guideDirty = true;
    }
    return saved;
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", config.theme === "dark" ? "dark" : "light");
    const quickBtn = $("quickThemeBtn");
    if (quickBtn) quickBtn.textContent = config.theme === "dark" ? "Light mode" : "Dark mode";
    const lightBtn = $("themeLightBtn");
    const darkBtn = $("themeDarkBtn");
    if (lightBtn && darkBtn) {
      lightBtn.classList.toggle("active", config.theme !== "dark");
      darkBtn.classList.toggle("active", config.theme === "dark");
    }
  }

  function switchView(viewId) {
    document.querySelectorAll(".view-panel").forEach((el) => el.classList.toggle("active", el.id === `view-${viewId}`));
    document.querySelectorAll(".nav-tab").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === viewId));
    if (viewId === "studio") renderCoverStudio();
    if (viewId === "preview") renderGuidePreview();
    if (viewId === "settings") renderSettings();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function getPdfButtonLabel() {
    const size = config.pdf && config.pdf.pageSize === "a5" ? "A5" : "A4";
    return `Download ${size} PDF`;
  }

  function updatePdfButtonLabels() {
    const label = getPdfButtonLabel();
    [$("studioExportPdfBtn"), $("exportFromSummaryBtn"), $("pvQuickPdfBtn")].filter(Boolean).forEach((btn) => {
      if (!btn.disabled || btn.textContent.startsWith("Download ")) {
        btn.textContent = label;
      }
    });
  }

  function syncConsentUI() {
    const cb = $("privacyConsentCheckbox");
    const allowed = !!config.privacyAcknowledged;
    if (cb) cb.checked = allowed;
    [$("generateGuideBtn"), $("generateGuideBottomBtn")].filter(Boolean).forEach((btn) => {
      btn.disabled = isGenerating || !allowed;
    });
  }

  function setBuildButtonsBusy(busy) {
    const allowed = !!config.privacyAcknowledged;
    [$("generateGuideBtn"), $("generateGuideBottomBtn")].filter(Boolean).forEach((btn) => {
      btn.disabled = busy || !allowed;
      btn.textContent = busy ? "Building guide..." : "Build emergency guide";
    });
  }

  function moveArrayItem(arr, fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= arr.length || toIdx >= arr.length) return false;
    const [item] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, item);
    return true;
  }

  // =========================================================================
  // 1. BUILDER VIEW
  // =========================================================================
  function renderBuilder() {
    $("modePostcodeBtn").classList.toggle("active", config.locationMode === "postcode");
    $("modeTownBtn").classList.toggle("active", config.locationMode === "town");
    const locInput = $("locationInput");
    locInput.value = config.locationQuery || "";
    const rotaInput = $("rotaBlockInput");
    if (rotaInput) rotaInput.value = config.rotaBlockCode || "";
    syncConsentUI();
    if (config.locationMode === "postcode") {
      locInput.placeholder = "e.g. RG30 2SY, WS13 8PE, EH1 1YZ";
      locInput.classList.add("postcode-input");
      $("locationHint").textContent = "Enter any UK postcode to look up local services, council details, and nearby hazards.";
    } else {
      locInput.placeholder = "e.g. York, Reading, Cardiff, Inverness";
      locInput.classList.remove("postcode-input");
      $("locationHint").textContent = "No postcode needed. The centre of this UK city or town will be used as your starting point.";
    }

    const ordered = getOrderedSections();
    const grid = $("sectionToggleGrid");
    grid.innerHTML = ordered.map((s, idx) => {
      const checked = !!config.sections[s.id];
      return `
        <div class="toggle-row ${checked ? "" : "is-off"}" draggable="true" data-sec-row="${s.id}">
          <div class="reorder-row-main">
            <span class="drag-handle" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
            <div>
              <div class="toggle-row-title">${escapeHtml(s.title)}</div>
              <p class="toggle-row-desc">${escapeHtml(s.desc)}</p>
            </div>
          </div>
          <label class="switch" aria-label="Toggle ${escapeHtml(s.title)}">
            <input type="checkbox" data-section-toggle="${s.id}" ${checked ? "checked" : ""}>
            <span class="switch-track"></span>
          </label>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("input[data-section-toggle]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const secId = cb.dataset.sectionToggle;
        config.sections[secId] = cb.checked;
        persist(false);
        renderBuilder();
        updateSummaryPanel();
        if (guideData) {
          refreshMissingForEnabledSections();
        }
      });
    });

    grid.querySelectorAll(".toggle-row[data-sec-row]").forEach((row) => {
      row.addEventListener("dragstart", (e) => {
        dragState = { kind: "section", id: row.dataset.secRow };
        row.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", row.dataset.secRow);
        }
      });
      row.addEventListener("dragend", () => {
        row.classList.remove("is-dragging");
        grid.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
        dragState = { kind: null, id: null };
      });
      row.addEventListener("dragover", (e) => {
        if (dragState.kind !== "section" || dragState.id === row.dataset.secRow) return;
        e.preventDefault();
        row.classList.add("drag-over");
      });
      row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("drag-over");
        if (dragState.kind !== "section" || !dragState.id) return;
        const fromIdx = config.sectionOrder.indexOf(dragState.id);
        const toIdx = config.sectionOrder.indexOf(row.dataset.secRow);
        if (moveArrayItem(config.sectionOrder, fromIdx, toIdx)) {
          persist(false);
          renderBuilder();
          if (guideData) renderGuidePreview();
        }
      });
    });

    const lovedPanel = $("lovedOnesPanel");
    lovedPanel.classList.toggle("hidden", !config.sections.routes);
    $("includeDrivingToggle").checked = !!config.includeDrivingRoutes;
    renderLovedOnesList();
    updateSummaryPanel();
  }

  function syncRoutesOrderToConfig() {
    if (!guideData || !Array.isArray(guideData.routes) || !guideData.routes.length) return;
    const orderIdx = new Map(config.lovedOnes.map((lv, i) => [lv.id, i]));
    guideData.routes.sort((a, b) => {
      const ia = orderIdx.has(a.lovedId) ? orderIdx.get(a.lovedId) : 999;
      const ib = orderIdx.has(b.lovedId) ? orderIdx.get(b.lovedId) : 999;
      return ia - ib;
    });
  }

  function renderLovedOnesList() {
    const list = $("lovedOnesList");
    if (!config.lovedOnes.length) {
      list.innerHTML = `<p class="field-hint" style="padding:12px 0">No destinations added yet. Click <strong>Add destination</strong> above to generate walking routes to family or friends.</p>`;
      return;
    }

    list.innerHTML = config.lovedOnes.map((item, idx) => `
      <div class="loved-row" draggable="true" data-loved-id="${escapeHtml(item.id)}">
        <div class="loved-row-head">
          <div style="display:inline-flex;align-items:center;gap:8px">
            <span class="drag-handle" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
            <span class="loved-row-label">Destination ${idx + 1}</span>
          </div>
          <button type="button" class="btn-link btn-link-danger" data-remove-loved="${escapeHtml(item.id)}">Remove</button>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label">Name</label>
            <input type="text" class="input" data-loved-field="name" data-loved-id="${escapeHtml(item.id)}" value="${escapeHtml(item.name)}" placeholder="e.g. Mum and Dad, Grandma, Sam">
          </div>
          <div class="field">
            <label class="field-label">UK postcode or town</label>
            <input type="text" class="input" data-loved-field="query" data-loved-id="${escapeHtml(item.id)}" value="${escapeHtml(item.query)}" placeholder="e.g. OX1 2JD or Bristol">
          </div>
        </div>
      </div>
    `).join("");

    list.querySelectorAll("input[data-loved-field]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const entry = config.lovedOnes.find((x) => x.id === inp.dataset.lovedId);
        if (entry) {
          entry[inp.dataset.lovedField] = inp.value;
          persist(true);
          updateSummaryPanel();
        }
      });
    });

    list.querySelectorAll("button[data-remove-loved]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const removeId = btn.dataset.removeLoved;
        config.lovedOnes = config.lovedOnes.filter((x) => x.id !== removeId);
        if (guideData && Array.isArray(guideData.routes)) {
          guideData.routes = guideData.routes.filter((r) => r.lovedId !== removeId);
          guideData.routeErrors = (guideData.routeErrors || []).filter((e) => e.lovedId !== removeId);
          syncActiveSources(guideData);
          renderGuidePreview();
        }
        persist(false);
        renderLovedOnesList();
        updateSummaryPanel();
      });
    });

    list.querySelectorAll(".loved-row[data-loved-id]").forEach((row) => {
      row.addEventListener("dragstart", (e) => {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
          e.preventDefault();
          return;
        }
        dragState = { kind: "loved", id: row.dataset.lovedId };
        row.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", row.dataset.lovedId);
        }
      });
      row.addEventListener("dragend", () => {
        row.classList.remove("is-dragging");
        list.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
        dragState = { kind: null, id: null };
      });
      row.addEventListener("dragover", (e) => {
        if (dragState.kind !== "loved" || dragState.id === row.dataset.lovedId) return;
        e.preventDefault();
        row.classList.add("drag-over");
      });
      row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("drag-over");
        if (dragState.kind !== "loved" || !dragState.id) return;
        const fromIdx = config.lovedOnes.findIndex((x) => x.id === dragState.id);
        const toIdx = config.lovedOnes.findIndex((x) => x.id === row.dataset.lovedId);
        if (moveArrayItem(config.lovedOnes, fromIdx, toIdx)) {
          persist(false);
          syncRoutesOrderToConfig();
          renderLovedOnesList();
          if (guideData) renderGuidePreview();
        }
      });
    });
  }

  function updateSummaryPanel() {
    const enabledSecs = window.HEB.DATA.SECTIONS.filter((s) => config.sections[s.id]).length;
    const enabledSrcs = window.HEB.DATA.DATA_SOURCES.filter((d) => config.dataSources[d.id]).length;
    const validLoved = config.sections.routes
      ? config.lovedOnes.filter((l) => (l.query || "").trim().length > 0).length
      : 0;

    $("sumLocation").textContent = (config.locationQuery || "").trim() || "Not set";
    $("sumSections").textContent = `${enabledSecs} of ${window.HEB.DATA.SECTIONS.length}`;
    $("sumRoutes").textContent = config.sections.routes
      ? `${validLoved} ${validLoved === 1 ? "destination" : "destinations"}`
      : "Excluded";
    $("sumSources").textContent = `${enabledSrcs} of ${window.HEB.DATA.DATA_SOURCES.length} active`;

    const hasGuide = !!guideData;
    $("exportFromSummaryBtn").disabled = !hasGuide;
    $("openPreviewFromSummaryBtn").disabled = !hasGuide;
    updatePdfButtonLabels();
  }

  // =========================================================================
  // 2. GUIDE GENERATION PIPELINE, SMART INCREMENTAL REFRESH & FULL RETRY
  // =========================================================================
  function renderFetchLog() {
    const html = Object.entries(lastLogMap).map(([key, it]) => `
      <li>
        <span>${escapeHtml(it.label)}</span>
        <span class="fetch-log-right">
          <span class="tabular fetch-status-${escapeHtml(it.state)}">${escapeHtml(it.detail)}</span>
          ${it.canRetry ? `<button type="button" class="btn-link" data-retry-source="${escapeHtml(key)}" style="padding:0">Retry</button>` : ""}
        </span>
      </li>
    `).join("");

    [$("fetchLogList"), $("previewFetchLogList")].filter(Boolean).forEach((ul) => {
      ul.classList.remove("hidden");
      ul.innerHTML = html;
      ul.querySelectorAll("button[data-retry-source]").forEach((btn) => {
        btn.addEventListener("click", () => retrySingleSource(btn.dataset.retrySource));
      });
    });
  }

  function setLogItem(key, label, state, detail, canRetry) {
    lastLogMap[key] = { label, state, detail, canRetry: !!canRetry };
    renderFetchLog();
  }

  function getDistUnit() {
    return config.pdf && config.pdf.distanceUnit === "km" ? "km" : "mi";
  }

  function fmtDist(distMi, distKm) {
    const isKm = getDistUnit() === "km";
    if (isKm) {
      const val = Number.isFinite(Number(distKm)) && distKm !== "" ? Number(distKm) : Number(distMi) * 1.60934;
      return Number.isFinite(val) ? `${val.toFixed(1)} km` : "-";
    }
    const val = Number.isFinite(Number(distMi)) && distMi !== "" ? Number(distMi) : Number(distKm) * 0.621371;
    return Number.isFinite(val) ? `${val.toFixed(1)} mi` : "-";
  }

  function fmtDistLong(distMi, distKm) {
    const isKm = getDistUnit() === "km";
    if (isKm) {
      const val = Number.isFinite(Number(distKm)) && distKm !== "" ? Number(distKm) : Number(distMi) * 1.60934;
      return Number.isFinite(val) ? `${val.toFixed(1)} km` : "-";
    }
    const val = Number.isFinite(Number(distMi)) && distMi !== "" ? Number(distMi) : Number(distKm) * 0.621371;
    return Number.isFinite(val) ? `${val.toFixed(1)} miles` : "-";
  }

  function fmtWind(mph) {
    const n = Number(mph);
    if (!Number.isFinite(n)) return "-";
    return getDistUnit() === "km" ? `${Math.round(n * 1.60934)} km/h` : `${n} mph`;
  }

  async function rerenderMapsForUnit() {
    if (!guideData || isGenerating) return;
    const unit = getDistUnit();
    const src = config.dataSources;
    const home = guideData.home;
    guideData.maps = guideData.maps || {};
    if (config.sections.localDirectory && guideData.maps.local) {
      guideData.maps.local = await window.HEB.MAPS.renderLocalMap(home, guideData.overpass, src.mapTiles, unit);
    }
    if (config.sections.hazards && guideData.maps.hazards) {
      guideData.maps.hazards = await window.HEB.MAPS.renderHazardRingMap(
        home,
        guideData.overpass && guideData.overpass.hazards,
        guideData.nuclearSites,
        guideData.weather,
        src.mapTiles,
        unit
      );
    }
    if (Array.isArray(guideData.routes) && guideData.routes.length) {
      for (const rt of guideData.routes) {
        if (rt.walking && rt.walkingMap) {
          rt.walkingMap = await window.HEB.MAPS.renderRouteMap(home, rt.dest, rt.walking, src.mapTiles, unit);
        }
        if (rt.driving && rt.drivingMap) {
          rt.drivingMap = await window.HEB.MAPS.renderRouteMap(home, rt.dest, rt.driving, src.mapTiles, unit);
        }
      }
    }
    renderGuidePreview();
  }

  async function buildRoutesForDestinations(home, validLoved, src) {
    const S = window.HEB.SERVICES;
    const routes = [];
    const routeErrors = [];
    for (const lv of validLoved) {
      try {
        const dest = await S.resolveUkLocation(lv.query, null, src);
        dest.customName = (lv.name || "").trim() || dest.town || lv.query;
        const walking = await S.fetchRoute(home, dest, "walking", src.osrmRouting);
        const walkingMap = await window.HEB.MAPS.renderRouteMap(home, dest, walking, src.mapTiles, getDistUnit());

        let driving = null, drivingMap = null;
        if (config.includeDrivingRoutes) {
          driving = await S.fetchRoute(home, dest, "driving", src.osrmRouting);
          drivingMap = await window.HEB.MAPS.renderRouteMap(home, dest, driving, src.mapTiles, getDistUnit());
        }
        routes.push({ lovedId: lv.id, query: lv.query, dest, walking, walkingMap, driving, drivingMap });
      } catch (err) {
        routeErrors.push({
          lovedId: lv.id,
          name: (lv.name || "").trim() || lv.query,
          query: lv.query,
          reason: (err && err.message) || "Could not locate or route to this destination."
        });
      }
    }
    return { routes, routeErrors };
  }

  // Smart incremental refresh: only fetch missing sources/maps required by newly enabled sections
  async function refreshMissingForEnabledSections() {
    if (!guideData || isGenerating) return;
    const S = window.HEB.SERVICES;
    const src = config.dataSources;
    const home = guideData.home;

    const needsOverpass = (config.sections.localDirectory || config.sections.hazards || config.sections.waterFood || config.sections.extras) && src.overpass && !guideData.overpass;
    const needsDno = (config.sections.localDirectory || config.sections.extras) && home.postcode && !home.isTownCentre && src.nesoDno && !guideData.dnoLookup;
    const needsPolice = config.sections.localDirectory && src.policeUk && !guideData.police;
    const needsWeather = (config.sections.hazards || config.sections.weather) && src.openMeteo && !guideData.weather;
    const needsFlood = config.sections.hazards && src.eaFlood && !guideData.flood;
    const needsNuclear = config.sections.hazards && src.onrNuclear && (!guideData.nuclearSites || !guideData.nuclearSites.length);
    const validLoved = config.sections.routes ? config.lovedOnes.filter((l) => (l.query || "").trim().length > 0) : [];
    const existingRouteIds = new Set((guideData.routes || []).map((r) => r.lovedId));
    const missingLoved = validLoved.filter((lv) => !existingRouteIds.has(lv.id));
    const needsLocalMap = config.sections.localDirectory && (!guideData.maps || !guideData.maps.local);
    const needsHazardMap = config.sections.hazards && (!guideData.maps || !guideData.maps.hazards);

    // Zero network work needed (e.g. toggling static sections or turning sections off)
    if (!needsOverpass && !needsDno && !needsPolice && !needsWeather && !needsFlood && !needsNuclear && !missingLoved.length && !needsLocalMap && !needsHazardMap) {
      syncActiveSources(guideData);
      renderGuidePreview();
      renderCoverStudio();
      return;
    }

    isGenerating = true;
    setBuildButtonsBusy(true);
    try {
      const tasks = [];
      let osmUpdated = false;
      let weatherUpdated = false;

      if (needsOverpass) {
        setLogItem("osm", "OpenStreetMap Overpass", "busy", "Querying...");
        tasks.push(
          S.fetchOverpassLocalData(home.lat, home.lon)
            .then((res) => {
              guideData.overpass = res;
              osmUpdated = true;
              const count = countOverpassRecords(res);
              setLogItem("osm", "OpenStreetMap Overpass", "ok", `${count} local ${count === 1 ? "record" : "records"}`);
            })
            .catch(() => setLogItem("osm", "OpenStreetMap Overpass", "warn", "Timed out", true))
        );
      }

      if (needsDno) {
        setLogItem("dno", "NESO DNO lookup", "busy", "Looking up...");
        tasks.push(
          S.fetchDnoByPostcode(home.postcode, true)
            .then((res) => {
              guideData.dnoLookup = res;
              if (res && res.code) {
                setLogItem("dno", "NESO DNO lookup", "ok", `DNO ${res.code} (${res.regionName})`);
              } else if (res && res.isNorthernIreland) {
                setLogItem("dno", "NESO DNO lookup", "ok", "NIE Networks (NI)");
              } else {
                setLogItem("dno", "NESO DNO lookup", "warn", "Not found", true);
              }
            })
            .catch(() => setLogItem("dno", "NESO DNO lookup", "warn", "Unavailable", true))
        );
      }

      if (needsPolice) {
        setLogItem("police", "Data.police.uk", "busy", "Looking up...");
        tasks.push(
          S.fetchPoliceNeighbourhood(home.lat, home.lon, home)
            .then((res) => {
              guideData.police = res;
              const detailLabel = res.source === "Postcodes.io" ? `${res.forceName} (via Postcodes.io)` : res.forceName;
              setLogItem("police", "Data.police.uk", "ok", detailLabel);
            })
            .catch(() => setLogItem("police", "Data.police.uk", "warn", "Unavailable", true))
        );
      }

      if (needsWeather) {
        setLogItem("weather", "Open-Meteo archive", "busy", "Analysing...");
        tasks.push(
          S.fetchWeatherAndHistory(home.lat, home.lon)
            .then((res) => {
              guideData.weather = res;
              weatherUpdated = true;
              setLogItem("weather", "Open-Meteo archive", "ok", `Wind ${res.prevailingWindFrom}`);
            })
            .catch(() => setLogItem("weather", "Open-Meteo archive", "warn", "Unavailable", true))
        );
      }

      if (needsFlood) {
        setLogItem("flood", "EA Flood Monitoring", "busy", "Checking...");
        tasks.push(
          S.fetchEaFloodData(home.lat, home.lon, home.country)
            .then((res) => {
              guideData.flood = res;
              if (res.status === "live") {
                setLogItem("flood", "EA Flood Monitoring", "ok", `${res.activeAlerts.length} alerts, ${res.stations.length} gauges`);
              } else if (res.status === "outside-england") {
                setLogItem("flood", "EA Flood Monitoring", "ok", res.authority || "Regional Floodline");
              } else {
                setLogItem("flood", "EA Flood Monitoring", "warn", "Floodline fallback", true);
              }
            })
        );
      }

      await Promise.all(tasks);

      if (needsNuclear || (config.sections.hazards && src.onrNuclear && weatherUpdated)) {
        guideData.nuclearSites = S.computeNearbyNuclearSites(home.lat, home.lon, guideData.weather && guideData.weather.prevailingWindFrom);
      }

      if (missingLoved.length) {
        setLogItem("routes", "Routes to loved ones", "busy", "Routing...");
        const built = await buildRoutesForDestinations(home, missingLoved, src);
        guideData.routes = (guideData.routes || []).concat(built.routes);
        guideData.routeErrors = (guideData.routeErrors || []).filter((e) => !missingLoved.some((m) => m.id === e.lovedId)).concat(built.routeErrors);
        syncRoutesOrderToConfig();
        const readyCount = guideData.routes.length;
        const hasErr = guideData.routeErrors.length > 0;
        setLogItem("routes", "Routes to loved ones", hasErr ? "warn" : "ok", `${readyCount} of ${validLoved.length} ready`, hasErr);
      }

      guideData.maps = guideData.maps || {};
      if (needsLocalMap || (config.sections.localDirectory && osmUpdated)) {
        setLogItem("maps", "Map rendering", "busy", "Drawing...");
        guideData.maps.local = await window.HEB.MAPS.renderLocalMap(home, guideData.overpass, src.mapTiles, getDistUnit());
        setLogItem("maps", "Map rendering", "ok", "Ready");
      }
      if (needsHazardMap || (config.sections.hazards && (osmUpdated || weatherUpdated))) {
        setLogItem("maps", "Map rendering", "busy", "Drawing...");
        guideData.maps.hazards = await window.HEB.MAPS.renderHazardRingMap(
          home,
          guideData.overpass && guideData.overpass.hazards,
          guideData.nuclearSites,
          guideData.weather,
          src.mapTiles,
          getDistUnit()
        );
        setLogItem("maps", "Map rendering", "ok", "Ready");
      }

      syncActiveSources(guideData);
      renderGuidePreview();
      renderCoverStudio();
    } finally {
      isGenerating = false;
      setBuildButtonsBusy(false);
    }
  }

  async function retrySingleSource(key) {
    if (!guideData || isGenerating) return;
    const S = window.HEB.SERVICES;
    const home = guideData.home;
    const src = config.dataSources;

    isGenerating = true;
    setBuildButtonsBusy(true);
    try {
      if (key === "osm") {
        setLogItem("osm", "OpenStreetMap Overpass", "busy", "Retrying...", false);
        try {
          const res = await S.fetchOverpassLocalData(home.lat, home.lon);
          guideData.overpass = res;
          const count = countOverpassRecords(res);
          setLogItem("osm", "OpenStreetMap Overpass", "ok", `${count} local ${count === 1 ? "record" : "records"}`, false);
          if (config.sections.localDirectory) {
            guideData.maps.local = await window.HEB.MAPS.renderLocalMap(home, res, src.mapTiles, getDistUnit());
          }
          if (config.sections.hazards) {
            guideData.maps.hazards = await window.HEB.MAPS.renderHazardRingMap(home, res.hazards, guideData.nuclearSites, guideData.weather, src.mapTiles, getDistUnit());
          }
        } catch (_) {
          setLogItem("osm", "OpenStreetMap Overpass", "warn", "Timed out", true);
        }
      } else if (key === "flood") {
        setLogItem("flood", "EA Flood Monitoring", "busy", "Retrying...", false);
        const res = await S.fetchEaFloodData(home.lat, home.lon, home.country);
        guideData.flood = res;
        if (res.status === "live") {
          setLogItem("flood", "EA Flood Monitoring", "ok", `${res.activeAlerts.length} alerts, ${res.stations.length} gauges`, false);
        } else if (res.status === "outside-england") {
          setLogItem("flood", "EA Flood Monitoring", "ok", res.authority || "Regional Floodline", false);
        } else {
          setLogItem("flood", "EA Flood Monitoring", "warn", "Floodline fallback", true);
        }
      } else if (key === "dno") {
        setLogItem("dno", "NESO DNO lookup", "busy", "Retrying...", false);
        try {
          const res = await S.fetchDnoByPostcode(home.postcode, true);
          guideData.dnoLookup = res;
          if (res && res.code) {
            setLogItem("dno", "NESO DNO lookup", "ok", `DNO ${res.code} (${res.regionName})`, false);
          } else if (res && res.isNorthernIreland) {
            setLogItem("dno", "NESO DNO lookup", "ok", "NIE Networks (NI)", false);
          } else {
            setLogItem("dno", "NESO DNO lookup", "warn", "Not found", true);
          }
        } catch (_) {
          setLogItem("dno", "NESO DNO lookup", "warn", "Unavailable", true);
        }
      } else if (key === "police") {
        setLogItem("police", "Data.police.uk", "busy", "Retrying...", false);
        try {
          const res = await S.fetchPoliceNeighbourhood(home.lat, home.lon, home);
          guideData.police = res;
          const detailLabel = res.source === "Postcodes.io" ? `${res.forceName} (via Postcodes.io)` : res.forceName;
          setLogItem("police", "Data.police.uk", "ok", detailLabel, false);
        } catch (_) {
          setLogItem("police", "Data.police.uk", "warn", "Unavailable", true);
        }
      } else if (key === "weather") {
        setLogItem("weather", "Open-Meteo archive", "busy", "Retrying...", false);
        try {
          const res = await S.fetchWeatherAndHistory(home.lat, home.lon);
          guideData.weather = res;
          setLogItem("weather", "Open-Meteo archive", "ok", `Wind ${res.prevailingWindFrom}`, false);
          if (config.sections.hazards && src.onrNuclear) {
            guideData.nuclearSites = S.computeNearbyNuclearSites(home.lat, home.lon, res.prevailingWindFrom);
          }
          if (config.sections.hazards) {
            guideData.maps.hazards = await window.HEB.MAPS.renderHazardRingMap(home, guideData.overpass && guideData.overpass.hazards, guideData.nuclearSites, res, src.mapTiles, getDistUnit());
          }
        } catch (_) {
          setLogItem("weather", "Open-Meteo archive", "warn", "Unavailable", true);
        }
      } else if (key === "routes") {
        const validLoved = config.sections.routes ? config.lovedOnes.filter((l) => (l.query || "").trim().length > 0) : [];
        if (validLoved.length) {
          setLogItem("routes", "Routes to loved ones", "busy", "Retrying...", false);
          const built = await buildRoutesForDestinations(home, validLoved, src);
          guideData.routes = built.routes;
          guideData.routeErrors = built.routeErrors;
          const hasErr = built.routeErrors.length > 0;
          setLogItem("routes", "Routes to loved ones", hasErr ? "warn" : "ok", `${built.routes.length} of ${validLoved.length} ready`, hasErr);
        }
      }

      syncActiveSources(guideData);
      renderGuidePreview();
    } finally {
      isGenerating = false;
      setBuildButtonsBusy(false);
    }
  }

  async function generateGuide(triggeredFromPreview, stayOnCurrentView) {
    if (isGenerating) return;
    const query = ($("locationInput").value || config.locationQuery || "").trim();
    const errBox = $("builderError");
    errBox.classList.add("hidden");

    if (!config.privacyAcknowledged) {
      errBox.textContent = "Please tick the privacy acknowledgement box above 'Build emergency guide' before building.";
      errBox.classList.remove("hidden");
      switchView("builder");
      return;
    }

    if (!query) {
      errBox.textContent = "Please enter a UK postcode or city/town first.";
      errBox.classList.remove("hidden");
      switchView("builder");
      return;
    }

    config.locationQuery = query;
    persist(false);

    isGenerating = true;
    setBuildButtonsBusy(true);
    lastLogMap = {};

    const pvLogWrap = $("previewFetchLogWrap");
    if (pvLogWrap) {
      pvLogWrap.classList.toggle("hidden", !triggeredFromPreview);
    }

    const src = config.dataSources;
    const S = window.HEB.SERVICES;

    try {
      setLogItem("geo", "Location lookup", "busy", "Resolving...");
      const home = await S.resolveUkLocation(query, config.locationMode, src);
      setLogItem("geo", "Location lookup", "ok", home.postcode || home.town);

      let regional = null;
      if (src.ukUtilities) {
        regional = window.HEB.DATA.lookupRegionalServices(home.country, home.region, home.council);
      }

      const needsOverpass = config.sections.localDirectory || config.sections.hazards || config.sections.waterFood || config.sections.extras;
      const needsDno = (config.sections.localDirectory || config.sections.extras) && !!home.postcode && !home.isTownCentre;
      const needsPolice = config.sections.localDirectory;
      const needsWeather = config.sections.hazards || config.sections.weather;
      const needsFlood = config.sections.hazards;

      let overpass = null, dnoLookup = null, police = null, weather = null, flood = null;
      const tasks = [];

      if (needsDno) {
        if (src.nesoDno) {
          setLogItem("dno", "NESO DNO lookup", "busy", "Looking up...");
          tasks.push(
            S.fetchDnoByPostcode(home.postcode, true)
              .then((res) => {
                dnoLookup = res;
                if (res && res.code) {
                  setLogItem("dno", "NESO DNO lookup", "ok", `DNO ${res.code} (${res.regionName})`);
                } else if (res && res.isNorthernIreland) {
                  setLogItem("dno", "NESO DNO lookup", "ok", "NIE Networks (NI)");
                } else {
                  setLogItem("dno", "NESO DNO lookup", "warn", "Not found", true);
                }
              })
              .catch(() => setLogItem("dno", "NESO DNO lookup", "warn", "Unavailable", true))
          );
        } else {
          setLogItem("dno", "NESO DNO lookup", "warn", "Disabled");
        }
      }

      if (needsOverpass) {
        if (src.overpass) {
          setLogItem("osm", "OpenStreetMap Overpass", "busy", "Querying...");
          tasks.push(
            S.fetchOverpassLocalData(home.lat, home.lon)
              .then((res) => {
                overpass = res;
                const count = countOverpassRecords(res);
                setLogItem("osm", "OpenStreetMap Overpass", "ok", `${count} local ${count === 1 ? "record" : "records"}`);
              })
              .catch(() => setLogItem("osm", "OpenStreetMap Overpass", "warn", "Timed out", true))
          );
        } else {
          setLogItem("osm", "OpenStreetMap Overpass", "warn", "Disabled");
        }
      }

      if (needsPolice) {
        if (src.policeUk) {
          setLogItem("police", "Data.police.uk", "busy", "Looking up...");
          tasks.push(
            S.fetchPoliceNeighbourhood(home.lat, home.lon, home)
              .then((res) => {
                police = res;
                if (res) {
                  const detailLabel = res.source === "Postcodes.io" ? `${res.forceName} (via Postcodes.io)` : res.forceName;
                  setLogItem("police", "Data.police.uk", "ok", detailLabel);
                } else {
                  setLogItem("police", "Data.police.uk", "warn", "Not found", true);
                }
              })
              .catch(() => setLogItem("police", "Data.police.uk", "warn", "Unavailable", true))
          );
        } else {
          setLogItem("police", "Data.police.uk", "warn", "Disabled");
        }
      }

      if (needsWeather) {
        if (src.openMeteo) {
          setLogItem("weather", "Open-Meteo archive", "busy", "Analysing...");
          tasks.push(
            S.fetchWeatherAndHistory(home.lat, home.lon)
              .then((res) => {
                weather = res;
                setLogItem("weather", "Open-Meteo archive", "ok", `Wind ${res.prevailingWindFrom}`);
              })
              .catch(() => setLogItem("weather", "Open-Meteo archive", "warn", "Unavailable", true))
          );
        } else {
          setLogItem("weather", "Open-Meteo archive", "warn", "Disabled");
        }
      }

      if (needsFlood) {
        if (src.eaFlood) {
          setLogItem("flood", "EA Flood Monitoring", "busy", "Checking...");
          tasks.push(
            S.fetchEaFloodData(home.lat, home.lon, home.country)
              .then((res) => {
                flood = res;
                if (res.status === "live") {
                  setLogItem("flood", "EA Flood Monitoring", "ok", `${res.activeAlerts.length} alerts, ${res.stations.length} gauges`);
                } else if (res.status === "outside-england") {
                  setLogItem("flood", "EA Flood Monitoring", "ok", res.authority || "Regional Floodline");
                } else {
                  setLogItem("flood", "EA Flood Monitoring", "warn", "Floodline fallback", true);
                }
              })
          );
        } else {
          setLogItem("flood", "EA Flood Monitoring", "warn", "Disabled");
        }
      }

      await Promise.all(tasks);

      let nuclearSites = [];
      if (config.sections.hazards && src.onrNuclear) {
        nuclearSites = S.computeNearbyNuclearSites(home.lat, home.lon, weather && weather.prevailingWindFrom);
      }

      let routes = [];
      let routeErrors = [];
      const validLoved = config.sections.routes
        ? config.lovedOnes.filter((l) => (l.query || "").trim().length > 0)
        : [];

      if (validLoved.length) {
        setLogItem("routes", "Routes to loved ones", "busy", "Routing...");
        const built = await buildRoutesForDestinations(home, validLoved, src);
        routes = built.routes;
        routeErrors = built.routeErrors;
        const hasErr = routeErrors.length > 0;
        setLogItem("routes", "Routes to loved ones", hasErr ? "warn" : "ok", `${routes.length} of ${validLoved.length} ready`, hasErr);
      }

      const maps = {};
      if (config.sections.localDirectory || config.sections.hazards) {
        setLogItem("maps", "Map rendering", "busy", "Drawing...");
        if (config.sections.localDirectory) {
          maps.local = await window.HEB.MAPS.renderLocalMap(home, overpass, src.mapTiles, getDistUnit());
        }
        if (config.sections.hazards) {
          maps.hazards = await window.HEB.MAPS.renderHazardRingMap(home, overpass && overpass.hazards, nuclearSites, weather, src.mapTiles, getDistUnit());
        }
        setLogItem("maps", "Map rendering", "ok", "Ready");
      }

      guideData = {
        generatedAt: new Date().toISOString(),
        home,
        regional,
        dnoLookup,
        overpass,
        police,
        weather,
        flood,
        nuclearSites,
        routes,
        routeErrors,
        maps,
        activeSourceIds: [],
        activeSourceObjects: [],
        activeSourceNames: []
      };
      syncActiveSources(guideData);
      guideDirty = false;

      updateSummaryPanel();
      renderGuidePreview();
      renderCoverStudio();
      if (!stayOnCurrentView) {
        switchView("preview");
      }
      if (pvLogWrap) pvLogWrap.classList.toggle("hidden", !triggeredFromPreview);
    } catch (err) {
      errBox.textContent = err.message || "Could not build the guide. Please check your location and try again.";
      errBox.classList.remove("hidden");
      if (pvLogWrap) pvLogWrap.classList.add("hidden");
    } finally {
      isGenerating = false;
      setBuildButtonsBusy(false);
    }
  }

  // =========================================================================
  // 3. INTERACTIVE GUIDE PREVIEW (Respects Custom Section Order)
  // =========================================================================
  function renderSectionHtml(secId, g) {
    if (secId === "first10") {
      return sectionWrap("first10", "The first 10 minutes", `
        <div class="reading-grid">
          ${window.HEB.DATA.FIRST_10_MINUTES.map((c) => `
            <div class="reading-item">
              <h3>${escapeHtml(c.title)}</h3>
              <ul>${c.steps.map((st) => `<li>${escapeHtml(st)}</li>`).join("")}</ul>
            </div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "firstAid") {
      const fam = window.HEB.DATA.FIRST_AID_METADATA;
      return sectionWrap("firstAid", `First aid (Source: ${fam.source}; Retrieved ${fam.retrievedDate})`, `
        <div class="reading-grid">
          ${window.HEB.DATA.FIRST_AID_GUIDES.map((fa) => `
            <div class="reading-item">
              <h3>${escapeHtml(fa.title)}</h3>
              <ul>${fa.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
            </div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "localDirectory") {
      const osm = g.overpass;
      const rows = [];
      if (osm) {
        (osm.hospitals || []).forEach((h) => rows.push(["Hospital" + (h.emergency ? " (A&E)" : ""), h.name, `${fmtDist(h.distMi, h.distKm)} ${h.compass}`, h.phone || h.address || "-"]));
        (osm.gps || []).slice(0, 4).forEach((x) => rows.push(["GP / Clinic", x.name, `${fmtDist(x.distMi, x.distKm)} ${x.compass}`, x.phone || x.address || "-"]));
        (osm.pharmacies || []).slice(0, 4).forEach((x) => rows.push(["Pharmacy", x.name, `${fmtDist(x.distMi, x.distKm)} ${x.compass}`, x.openingHours || x.phone || x.address || "-"]));
        (osm.policeStations || []).slice(0, 2).forEach((x) => rows.push(["Police station", x.name, `${fmtDist(x.distMi, x.distKm)} ${x.compass}`, x.address || "101 / 999"]));
        (osm.fireStations || []).slice(0, 2).forEach((x) => rows.push(["Fire station", x.name, `${fmtDist(x.distMi, x.distKm)} ${x.compass}`, x.address || "999"]));
      }

      return sectionWrap("localDirectory", "Local area, maps, and emergency directory", `
        ${g.maps && g.maps.local ? `
          <div class="map-grid">
            <figure class="map-figure">
              <img src="${g.maps.local}" alt="Local street map">
              <figcaption><span>Red: Home. Blue H: Hospital. Green Rx: Pharmacy. Cyan W: Water source.</span><span class="tabular">${escapeHtml(g.home.postcode || g.home.town)}</span></figcaption>
            </figure>
          </div>
        ` : ""}
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Service</th><th>Number</th><th>Notes</th></tr></thead>
            <tbody>
              ${window.HEB.DATA.UK_NATIONAL_NUMBERS.map((n) => `<tr><td><strong>${escapeHtml(n.service)}</strong></td><td>${escapeHtml(n.number)}</td><td>${escapeHtml(n.note)}</td></tr>`).join("")}
              ${g.regional ? `
                <tr><td><strong>Electricity network</strong></td><td>${escapeHtml(g.regional.dno)}</td><td>${escapeHtml(g.regional.dnoReporting)}</td></tr>
                <tr><td><strong>Water company</strong></td><td>${escapeHtml(g.regional.water)}</td><td>Mains water supply and leaks</td></tr>
                <tr><td><strong>${escapeHtml(g.regional.floodAuthority)}</strong></td><td>${escapeHtml(g.regional.floodPhone)}</td><td>24/7 flood advice${g.regional.floodWeb ? ` · ${escapeHtml(g.regional.floodWeb)}` : ""}</td></tr>
                <tr><td><strong>BBC Local Radio</strong></td><td>${escapeHtml(g.regional.bbcLocal)}</td><td>County flood, road, and utility updates</td></tr>
                <tr><td><strong>National Emergency Radio</strong></td><td>${escapeHtml(g.regional.bbcNational)}</td><td>Power-resilient national broadcasts</td></tr>
              ` : ""}
              ${g.police ? `<tr><td><strong>Local policing team</strong></td><td>${escapeHtml(g.police.forceName)}</td><td>${escapeHtml(g.police.teamName)}</td></tr>` : ""}
            </tbody>
          </table>
        </div>
        <h3>Key household utility codes (where to find them)</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Utility</th><th>Code / reference</th><th>Purpose</th><th>Where to find it</th></tr></thead>
            <tbody>
              ${window.HEB.DATA.UK_UTILITY_CODES.map((u) => {
                let extraHtml = "";
                if (u.code.startsWith("DNO") && g.dnoLookup && g.dnoLookup.code) {
                  extraHtml = ` Your code is: <strong>${escapeHtml(g.dnoLookup.code)}</strong>. <em>Double-check this using your electricity bill.</em>`;
                } else if (u.code.startsWith("Rota block") && config.rotaBlockCode) {
                  extraHtml = ` Your code is: <strong>${escapeHtml(config.rotaBlockCode)}</strong>. <em>Double-check this using your electricity bill.</em>`;
                }
                return `<tr><td><strong>${escapeHtml(u.utility)}</strong></td><td><strong>${escapeHtml(u.code)}</strong></td><td>${escapeHtml(u.purpose)}</td><td>${escapeHtml(u.whereToFind)}${extraHtml}</td></tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
        ${rows.length ? `
          <h3>Nearest mapped services (OpenStreetMap)</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Type</th><th>Name</th><th>Distance</th><th>Details</th></tr></thead>
              <tbody>${rows.map((r) => `<tr><td><strong>${escapeHtml(r[0])}</strong></td><td>${escapeHtml(r[1])}</td><td>${escapeHtml(r[2])}</td><td>${escapeHtml(r[3])}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        ` : `<div class="notice">OpenStreetMap local services were not loaded. Use the Retry button in the Builder summary or check your connection.</div>`}
      `);
    }

    if (secId === "hazards") {
      const ringText = getDistUnit() === "km" ? "2, 5, and 10 km" : "2, 5, and 10 mile";
      return sectionWrap("hazards", "Hazards, flood risk, and shelter zones", `
        ${g.maps && g.maps.hazards ? `
          <div class="map-grid">
            <figure class="map-figure">
              <img src="${g.maps.hazards}" alt="${ringText} hazard ring map">
              <figcaption><span>${ringText} concentric rings around home.</span><span class="tabular">${g.weather ? `Prevailing wind: ${escapeHtml(g.weather.prevailingWindFrom)} toward ${escapeHtml(g.weather.prevailingWindToward)}` : ""}</span></figcaption>
            </figure>
          </div>
        ` : ""}
        ${g.nuclearSites && g.nuclearSites.length ? `
          <h3>Nearest ONR licensed UK nuclear sites</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Site</th><th>Type</th><th>Distance and bearing</th><th>Wind relationship</th></tr></thead>
              <tbody>${g.nuclearSites.map((n) => `<tr><td><strong>${escapeHtml(n.name)}</strong></td><td>${escapeHtml(n.type)}</td><td>${escapeHtml(fmtDist(n.distMi, n.distKm))} ${escapeHtml(n.compass)}</td><td>${escapeHtml(n.downwindNote)}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        ` : ""}
        ${g.overpass && g.overpass.hazards && g.overpass.hazards.length ? `
          <h3>Nearby industrial, power, and storage facilities</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Facility</th><th>Category</th><th>Distance and bearing</th></tr></thead>
              <tbody>${g.overpass.hazards.map((h) => `<tr><td><strong>${escapeHtml(h.name)}</strong></td><td>${escapeHtml(h.kind)}</td><td>${escapeHtml(fmtDist(h.distMi, h.distKm))} ${escapeHtml(h.compass)}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        ` : ""}
        ${g.flood ? `
          <div class="notice">
            <div class="notice-title">Flood monitoring</div>
            <div>${escapeHtml(
              g.flood.status === "live"
                ? `Live Environment Agency flood monitoring checked: ${g.flood.activeAlerts.length} active alert(s) and ${g.flood.stations.length} nearby river/sea gauge(s) within ${getDistUnit() === "km" ? `${g.flood.radiusKm || 10} km` : `${((g.flood.radiusKm || 10) * 0.621371).toFixed(1)} miles`}.`
                : g.flood.note
            )}</div>
            ${g.flood.portalUrl ? `<div style="margin-top:6px"><a href="${escapeHtml(g.flood.portalUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--ink);font-weight:600">${escapeHtml(g.flood.portalUrl)}</a></div>` : ""}
          </div>
          ${g.flood.stations && g.flood.stations.length ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Monitoring station</th><th>River / waterbody</th><th>Distance</th></tr></thead>
                <tbody>${g.flood.stations.map((s) => `<tr><td><strong>${escapeHtml(s.label)}</strong></td><td>${escapeHtml(s.riverName || s.town || "-")}</td><td>${s.distMi || s.distKm ? escapeHtml(fmtDist(s.distMi, s.distKm)) : "-"}</td></tr>`).join("")}</tbody>
              </table>
            </div>
          ` : ""}
        ` : ""}
      `);
    }

    if (secId === "procedures") {
      return sectionWrap("procedures", "Specific UK emergency procedures", `
        <div class="reading-grid">
          ${window.HEB.DATA.UK_PROCEDURES.map((p) => `
            <div class="reading-item">
              <h3>${escapeHtml(p.title)}</h3>
              <ul>${p.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
            </div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "waterFood") {
      const filterImg = window.HEB.GRAPHICS.getDiagramDataUrl("water-filter");
      const tarpImg = window.HEB.GRAPHICS.getDiagramDataUrl("rain-tarp");
      return sectionWrap("waterFood", "Water, food, and sanitation", `
        ${g.overpass && g.overpass.waterSources && g.overpass.waterSources.length ? `
          <h3>Nearest mapped potential water sources</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Name</th><th>Type</th><th>Distance and bearing</th></tr></thead>
              <tbody>${g.overpass.waterSources.map((w) => `<tr><td><strong>${escapeHtml(w.name)}</strong></td><td>${escapeHtml(w.kind)}</td><td>${escapeHtml(fmtDist(w.distMi, w.distKm))} ${escapeHtml(w.compass)}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        ` : ""}
        <div class="map-grid">
          ${filterImg ? `<figure class="map-figure"><img src="${filterImg}" alt="Improvised bottle water filter diagram"><figcaption><span>Diagram A: Improvised layered bottle water filter (always boil or disinfect after filtering).</span></figcaption></figure>` : ""}
          ${tarpImg ? `<figure class="map-figure"><img src="${tarpImg}" alt="Rainwater collection tarp diagram"><figcaption><span>Diagram B: Emergency rainwater collection tarpaulin setup.</span></figcaption></figure>` : ""}
        </div>
        <div class="reading-grid">
          ${window.HEB.DATA.WATER_FOOD_GUIDE.purificationSteps.map((st) => `
            <div class="reading-item">
              <h3>${escapeHtml(st.step)}</h3>
              <p style="margin:0;color:var(--ink-secondary)">${escapeHtml(st.detail)}</p>
            </div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "warmthRadio") {
      return sectionWrap("warmthRadio", "Warmth, light, and emergency radio", `
        ${g.regional ? `
          <div class="notice" style="margin-bottom:20px">
            <div class="notice-title">Emergency FM radio frequencies</div>
            <div><strong>BBC Local:</strong> ${escapeHtml(g.regional.bbcLocal)}</div>
            <div><strong>National:</strong> ${escapeHtml(g.regional.bbcNational)}</div>
          </div>
        ` : ""}
        <div class="reading-grid">
          ${window.HEB.DATA.WARMTH_RADIO_GUIDE.map((w) => `
            <div class="reading-item"><h3>${escapeHtml(w.title)}</h3><ul>${w.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul></div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "cmoScripts") {
      const cmo = window.HEB.DATA.UK_CMO_SCRIPTS;
      return sectionWrap("cmoScripts", "UK Government power outage radio scripts (UK CMOs)", `
        <p class="block-desc">${escapeHtml(cmo.attribution)}</p>
        <div class="reading-grid">
          ${cmo.scripts.map((sc) => `
            <div class="reading-item">
              <h3>${escapeHtml(sc.title)}</h3>
              <p style="margin:0 0 8px;font-style:italic;color:var(--ink-muted)">"${escapeHtml(sc.opening)}"</p>
              <ul>${sc.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}</ul>
            </div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "routes") {
      const errBanner = g.routeErrors && g.routeErrors.length ? `
        <div class="notice notice-accent" style="margin-bottom:20px">
          <div class="notice-title">Some destinations could not be routed</div>
          <ul style="margin:6px 0 8px;padding-left:18px">
            ${g.routeErrors.map((e) => `<li><strong>${escapeHtml(e.name)}</strong> (${escapeHtml(e.query)}): ${escapeHtml(e.reason)}</li>`).join("")}
          </ul>
          <button type="button" class="btn-link" id="pvRetryRoutesBtn">Retry routes</button>
        </div>
      ` : "";

      const body = !g.routes.length && !(g.routeErrors && g.routeErrors.length)
        ? `<div class="notice">No loved-one destinations were entered. Add named postcodes or towns in the Builder tab to generate custom walking and driving route maps.</div>`
        : errBanner + g.routes.map((rt) => `
            <div style="padding-bottom:28px;margin-bottom:28px;border-bottom:1px solid var(--line-subtle)">
              <h3 style="margin-top:0">${escapeHtml(rt.dest.customName)} (${escapeHtml(rt.dest.label)})</h3>
              <p class="field-hint" style="margin-bottom:14px">
                Walking distance: <strong>${escapeHtml(fmtDistLong(rt.walking.distMi, rt.walking.distKm))}</strong>. Adult pace: ${escapeHtml(rt.walking.adultWalkTime)}. Family pace: ${escapeHtml(rt.walking.familyWalkTime)}.
              </p>
              <div class="map-grid">
                ${rt.walkingMap ? `<figure class="map-figure"><img src="${rt.walkingMap}" alt="Walking route"><figcaption><span>Walking route (avoids motorways)</span><span class="tabular">${escapeHtml(fmtDist(rt.walking.distMi, rt.walking.distKm))}</span></figcaption></figure>` : ""}
                ${rt.drivingMap ? `<figure class="map-figure"><img src="${rt.drivingMap}" alt="Driving route"><figcaption><span>Driving route</span><span class="tabular">${escapeHtml(fmtDist(rt.driving.distMi, rt.driving.distKm))}, ${escapeHtml(rt.driving.driveTime)}</span></figcaption></figure>` : ""}
              </div>
              ${rt.walking.stopovers && rt.walking.stopovers.length ? `
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Stage</th><th>Distance</th><th>Suggested stopover area</th></tr></thead>
                    <tbody>${rt.walking.stopovers.map((s) => {
                      const stopDist = getDistUnit() === "km"
                        ? (s.cumKm || `${(parseFloat(s.cumMiles) * 1.60934).toFixed(1)} km`)
                        : s.cumMiles;
                      return `<tr><td><strong>${escapeHtml(s.day)}</strong></td><td>${escapeHtml(stopDist)}</td><td>${escapeHtml(s.note)}</td></tr>`;
                    }).join("")}</tbody>
                  </table>
                </div>
              ` : ""}
            </div>
          `).join("");

      return sectionWrap("routes", "Routes to loved ones", body);
    }

    if (secId === "weather") {
      return sectionWrap("weather", "Local weather profile and 10-year extremes", `
        ${g.weather ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>10-year local metric</th><th>Recorded value</th><th>Date or period</th></tr></thead>
              <tbody>
                <tr><td><strong>Highest daily temperature</strong></td><td>${escapeHtml(g.weather.maxTempC)} °C</td><td>${escapeHtml(g.weather.maxTempDate)}</td></tr>
                <tr><td><strong>Lowest daily temperature</strong></td><td>${escapeHtml(g.weather.minTempC)} °C</td><td>${escapeHtml(g.weather.minTempDate)}</td></tr>
                <tr><td><strong>Wettest single day</strong></td><td>${escapeHtml(g.weather.maxRainMm)} mm</td><td>${escapeHtml(g.weather.maxRainDate)}</td></tr>
                <tr><td><strong>Strongest wind speed</strong></td><td>${escapeHtml(fmtWind(g.weather.maxWindMph))}</td><td>${escapeHtml(g.weather.maxWindDate)}</td></tr>
                <tr><td><strong>Average rainfall and frost days</strong></td><td>${escapeHtml(g.weather.avgAnnualRainMm)} mm / ${escapeHtml(g.weather.avgFrostDaysPerYear)} frost days per year</td><td>${escapeHtml(g.weather.periodStart)} to ${escapeHtml(g.weather.periodEnd)}</td></tr>
              </tbody>
            </table>
          </div>
        ` : `<div class="notice">Open-Meteo weather archive was disabled or unavailable.</div>`}
      `);
    }

    if (secId === "checklists") {
      return sectionWrap("checklists", "Preparedness checklists", `
        <div class="notice" style="margin-bottom:20px">
          <div class="notice-title">Household planning tips (British Red Cross 72-hour guide)</div>
          <ul style="margin:6px 0 0;padding-left:18px">${window.HEB.DATA.RED_CROSS_PLAN_TIPS.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
        </div>
        <div class="reading-grid">
          ${window.HEB.DATA.CHECKLISTS.map((cl) => `
            <div class="reading-item">
              <h3>${escapeHtml(cl.title)}</h3>
              <ul>${cl.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>
            </div>
          `).join("")}
        </div>
      `);
    }

    if (secId === "dataSourcesList") {
      const srcList = g.activeSourceObjects || [];
      return sectionWrap("dataSourcesList", "Data sources and reference URLs", `
        <p class="block-desc">All information in this handbook was assembled locally from the following public UK data sources and official reference publications.</p>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Source</th><th>Type</th><th>URL</th></tr></thead>
            <tbody>
              ${srcList.map((ds) => `
                <tr>
                  <td><strong>${escapeHtml(ds.name)}</strong></td>
                  <td>${escapeHtml(ds.kind)}</td>
                  <td style="word-break:break-all"><a href="${escapeHtml(ds.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--ink)">${escapeHtml(ds.url)}</a></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `);
    }

    if (secId === "extras") {
      const sizeLabel = config.pdf && config.pdf.pageSize === "a5" ? "A5" : "A4";
      return sectionWrap("extras", "Printable fridge sheet and wallet cards", `
        <div class="notice">
          <div class="notice-title">Included in ${sizeLabel} PDF export</div>
          Your downloaded PDF includes a 1-page Fridge Quick-Reference Sheet (pre-filled with your local numbers and FM frequencies plus blank write-in lines for utility shut-offs and meeting points) and 4 cut-out Wallet Emergency Cards.
        </div>
      `);
    }

    return "";
  }

  function renderGuidePreview() {
    const container = $("previewContainer");
    if (!guideData) {
      const hasLoc = (config.locationQuery || "").trim().length > 0;
      container.innerHTML = `
        <div class="empty-state">
          <h2>No guide generated yet</h2>
          <p>${hasLoc
            ? `Your starting location is set to <strong>${escapeHtml(config.locationQuery)}</strong>. Build your handbook now to inspect local maps, emergency numbers, and routes.`
            : "Enter a UK postcode or town in the Builder tab, then build your handbook to review maps, local services, and routes here."}</p>
          <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" id="previewBuildNowBtn">${hasLoc ? "Build emergency guide" : "Go to Builder"}</button>
            ${hasLoc ? `<button type="button" class="btn-link" id="emptyGoBuilderBtn">Edit settings in Builder</button>` : ""}
          </div>
        </div>
      `;
      $("previewBuildNowBtn").addEventListener("click", () => {
        if (hasLoc) generateGuide(true);
        else switchView("builder");
      });
      const b = $("emptyGoBuilderBtn");
      if (b) b.addEventListener("click", () => switchView("builder"));
      return;
    }

    const g = guideData;
    const enabled = getOrderedSections().filter((s) => config.sections[s.id]);
    const createdStr = new Date(g.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

    let html = "";
    if (guideDirty) {
      html += `
        <div class="notice notice-accent" style="margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
          <div>
            <div class="notice-title">Your settings have changed</div>
            Rebuild the guide to refresh this preview and PDF with your latest location, destinations, or data sources.
          </div>
          <button type="button" class="btn btn-primary" id="previewRebuildBtn">Build emergency guide</button>
        </div>
      `;
    }

    html += `
      <div class="preview-bar">
        <div>
          <div class="preview-loc">${escapeHtml(g.home.label)}</div>
          <div class="preview-meta">
            ${g.home.lat.toFixed(5)}°N, ${Math.abs(g.home.lon).toFixed(5)}°${g.home.lon < 0 ? "W" : "E"} · ${escapeHtml(g.home.council || g.home.country)} · Built ${escapeHtml(createdStr)}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
          <button type="button" class="btn-link" id="pvOpenStudioBtn">Customise cover</button>
          <button type="button" class="btn btn-primary" id="pvQuickPdfBtn">${escapeHtml(getPdfButtonLabel())}</button>
        </div>
      </div>

      <nav class="preview-jump" aria-label="Guide sections">
        ${enabled.map((s) => `<a href="#sec-${escapeHtml(s.id)}">${escapeHtml(s.short)}</a>`).join("")}
      </nav>
    `;

    enabled.forEach((sec) => {
      html += renderSectionHtml(sec.id, g);
    });

    container.innerHTML = html;
    const rb = $("previewRebuildBtn");
    if (rb) rb.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      generateGuide(true);
    });
    const retryRoutesBtn = $("pvRetryRoutesBtn");
    if (retryRoutesBtn) retryRoutesBtn.addEventListener("click", () => retrySingleSource("routes"));
    $("pvOpenStudioBtn").addEventListener("click", () => switchView("studio"));
    $("pvQuickPdfBtn").addEventListener("click", handlePdfExport);
  }

  function sectionWrap(id, title, bodyHtml) {
    return `
      <section class="preview-section" id="sec-${escapeHtml(id)}">
        <h2>${escapeHtml(title)}</h2>
        ${bodyHtml}
      </section>
    `;
  }

  // =========================================================================
  // 4. PDF COVER STUDIO
  // =========================================================================
  function renderCoverStudio() {
    const cov = config.cover;
    $("coverEnabledToggle").checked = !!cov.enabled;
    $("coverSettingsGroup").classList.toggle("hidden", !cov.enabled);

    $("coverTitleInput").value = cov.title || "";
    $("coverSubtitleInput").value = cov.subtitle || "";

    document.querySelectorAll("button[data-graphic-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.graphicMode === cov.graphicMode);
    });

    $("graphicPickerWrap").classList.toggle("hidden", cov.graphicMode === "none");
    $("logoControlsWrap").classList.toggle("hidden", cov.graphicMode !== "logo");
    $("fullpageControlsWrap").classList.toggle("hidden", cov.graphicMode !== "fullpage");

    const list = cov.graphicMode === "fullpage" ? window.HEB.GRAPHICS.BUILTIN_FULLPAGE : window.HEB.GRAPHICS.BUILTIN_LOGOS;
    const selectedId = cov.graphicMode === "fullpage" ? cov.fullPageGraphicId : cov.logoGraphicId;
    const picker = $("builtinGraphicGrid");

    let pickerHtml = list.map((g) => `
      <button type="button" class="graphic-option ${selectedId === g.id ? "selected" : ""}" data-select-graphic="${escapeHtml(g.id)}">
        <span class="graphic-thumb"><img src="${escapeHtml(window.HEB.GRAPHICS.getAssetDataUrl(g.id))}" alt="${escapeHtml(g.name)}"></span>
        <span>${escapeHtml(g.name)}</span>
      </button>
    `).join("");

    const safeCustomUrl = window.HEB.STATE.isSafeImageDataUrl(cov.customImageDataUrl) ? cov.customImageDataUrl : "";
    if (safeCustomUrl) {
      pickerHtml += `
        <button type="button" class="graphic-option ${selectedId === "custom" ? "selected" : ""}" data-select-graphic="custom">
          <span class="graphic-thumb"><img src="${escapeHtml(safeCustomUrl)}" alt="Custom upload"></span>
          <span>${escapeHtml(cov.customImageName || "Uploaded")}</span>
        </button>
      `;
    }
    $("removeCustomGraphicBtn").classList.toggle("hidden", !safeCustomUrl);
    picker.innerHTML = pickerHtml;

    picker.querySelectorAll("button[data-select-graphic]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (cov.graphicMode === "fullpage") cov.fullPageGraphicId = btn.dataset.selectGraphic;
        else cov.logoGraphicId = btn.dataset.selectGraphic;
        persist(false);
        renderCoverStudio();
      });
    });

    document.querySelectorAll("button[data-logo-pos]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.logoPos === cov.logoPosition);
    });

    const logoSizeMm = cov.logoSizeMm || 34;
    $("logoSizeSlider").value = logoSizeMm;
    $("logoSizeValue").textContent = `${logoSizeMm} mm`;
    const resetLogoSizeBtn = $("resetLogoSizeBtn");
    if (resetLogoSizeBtn) resetLogoSizeBtn.disabled = logoSizeMm === 34;

    const fullOpacity = cov.fullPageOpacity || 18;
    $("fullPageOpacitySlider").value = fullOpacity;
    $("fullPageOpacityValue").textContent = `${fullOpacity}%`;
    const resetOpacityBtn = $("resetOpacityBtn");
    if (resetOpacityBtn) resetOpacityBtn.disabled = fullOpacity === 18;

    // Print & page layout controls
    document.querySelectorAll("button[data-page-size]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pageSize === (config.pdf.pageSize || "a4"));
    });
    const distUnit = getDistUnit();
    document.querySelectorAll("button[data-distance-unit]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.distanceUnit === distUnit);
    });
    const notesCount = config.pdf.blankNotesPages || 0;
    document.querySelectorAll("button[data-notes-pages]").forEach((btn) => {
      btn.classList.toggle("active", parseInt(btn.dataset.notesPages, 10) === notesCount);
    });
    const notesStyleField = $("notesStyleField");
    if (notesStyleField) notesStyleField.classList.toggle("hidden", notesCount === 0);
    const notesStyle = config.pdf.blankNotesStyle || "lined";
    document.querySelectorAll("button[data-notes-style]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.notesStyle === notesStyle);
    });
    $("duplexMarginsToggle").checked = !!config.pdf.duplexMargins;
    $("monochromeToggle").checked = !!config.pdf.monochrome;

    $("includeDateToggle").checked = !!config.pdf.includeCreationDate;
    $("includeReviewDateToggle").checked = !!config.pdf.includeReviewDate;
    $("reviewDateRow").classList.toggle("hidden", !config.pdf.includeCreationDate);

    $("includePageNumToggle").checked = !!config.pdf.includePageNumbers;
    $("includeCoverPageNumToggle").checked = !!config.pdf.includeCoverPageNumber;
    $("coverPageNumRow").classList.toggle("hidden", !(cov.enabled && config.pdf.includePageNumbers));

    $("studioExportPdfBtn").disabled = !guideData;
    $("studioNoGuideNotice").classList.toggle("hidden", !!guideData);
    updatePdfButtonLabels();

    renderLiveA4CoverPreview();
  }

  function renderLiveA4CoverPreview() {
    const stage = $("a4LivePreview");
    const cov = config.cover;

    if (!cov.enabled) {
      stage.innerHTML = `
        <div class="a4-disabled-state">
          <strong>Cover page turned off</strong>
          <p style="font-size:var(--text-sm);margin:8px 0 0">Your cover title, graphic, position, and opacity settings are preserved if you turn the cover page back on.</p>
        </div>
      `;
      return;
    }

    const locLabel = guideData
      ? guideData.home.label
      : ((config.locationQuery || "").trim() || "RG30 2SY, Reading (Sample)");
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const reviewDate = new Date(now);
    reviewDate.setFullYear(reviewDate.getFullYear() + 1);
    const reviewStr = reviewDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

    const safeCustom = window.HEB.STATE.isSafeImageDataUrl(cov.customImageDataUrl) ? cov.customImageDataUrl : "";
    const imgUrl = cov.graphicMode !== "none"
      ? window.HEB.GRAPHICS.getGraphicDataUrl(
          cov.graphicMode,
          cov.graphicMode === "fullpage" ? cov.fullPageGraphicId : cov.logoGraphicId,
          safeCustom
        )
      : "";

    const logoPx = Math.round((cov.logoSizeMm || 34) * 1.75);
    const isTopLogo = cov.graphicMode === "logo" && (
      cov.logoPosition === "top-left" ||
      cov.logoPosition === "top-center" ||
      cov.logoPosition === "top-right"
    );
    const topPad = isTopLogo ? `${logoPx + 9}px` : "22px";

    const showCoverPgNum = config.pdf.includePageNumbers && config.pdf.includeCoverPageNumber;
    const footerRightParts = [`v${window.HEB.VERSION || "1.1.4"}`];
    if (config.pdf.includeCreationDate) {
      footerRightParts.push(`Created ${dateStr}`);
      if (config.pdf.includeReviewDate) footerRightParts.push(`Review ${reviewStr}`);
    }
    if (showCoverPgNum) footerRightParts.push("Page 1");

    const qjItems = [
      { q: "Something just happened?", sec: "first10" },
      { q: "Need local help or numbers?", sec: "localDirectory" },
      { q: "Getting to loved ones?", sec: "routes" }
    ].filter((c) => !!config.sections[c.sec]);

    const isA5 = config.pdf.pageSize === "a5";
    const isMono = !!config.pdf.monochrome;
    const capBits = [
      isA5 ? "A5 portrait (148 × 210 mm)" : "A4 portrait (210 × 297 mm)",
      config.pdf.duplexMargins ? "Duplex margins" : null,
      isMono ? "Monochrome" : null,
      showCoverPgNum ? "Cover numbered Page 1" : "No page number on cover"
    ].filter(Boolean);

    stage.innerHTML = `
      <div class="a4-paper ${isMono ? "is-mono" : ""}">
        ${cov.graphicMode === "fullpage" && imgUrl ? `<img class="a4-fullbg" src="${escapeHtml(imgUrl)}" style="opacity:${(cov.fullPageOpacity || 18) / 100}" alt="">` : ""}
        ${cov.graphicMode === "logo" && imgUrl ? `<div class="a4-logo-layer pos-${escapeHtml(cov.logoPosition)}" style="width:${logoPx}px;height:${logoPx}px"><img src="${escapeHtml(imgUrl)}" alt="Cover logo"></div>` : ""}
        <div class="a4-content">
          <div style="padding-top:${topPad}">
            <h2 class="a4-title">${escapeHtml(cov.title || "Household Emergency Book")}</h2>
            ${cov.subtitle ? `<p class="a4-subtitle">${escapeHtml(cov.subtitle)}</p>` : ""}
            <div class="a4-loc-box">
              <div class="a4-loc-val">${escapeHtml(locLabel)}</div>
            </div>
            ${qjItems.length ? `
              <div class="a4-quickjump" style="grid-template-columns:repeat(${qjItems.length}, 1fr)">
                ${qjItems.map((c) => `<div class="a4-qj-card"><div class="a4-qj-q">${escapeHtml(c.q)}</div><div class="a4-qj-p">Auto page #</div></div>`).join("")}
              </div>
            ` : ""}
          </div>
          <div class="a4-footer">
            <span>999 / 112 · NHS 111 · Power 105</span>
            <span>${escapeHtml(footerRightParts.join(" · "))}</span>
          </div>
        </div>
      </div>
      <div class="a4-caption">${escapeHtml(capBits.join(" · "))}.</div>
    `;
  }

  async function handlePdfExport() {
    if (!guideData) return;
    if (guideDirty && !isGenerating) {
      await generateGuide(false, true);
    }
    const btns = [$("studioExportPdfBtn"), $("exportFromSummaryBtn"), $("pvQuickPdfBtn")].filter(Boolean);
    btns.forEach((b) => { b.disabled = true; b.dataset.prev = b.textContent; b.textContent = "Generating PDF..."; });
    try {
      await window.HEB.PDF.exportPdfBook(guideData, config);
    } catch (err) {
      alert("PDF export failed: " + (err.message || err));
    } finally {
      const label = getPdfButtonLabel();
      btns.forEach((b) => { b.disabled = false; b.textContent = label; });
    }
  }

  // =========================================================================
  // 5. SETTINGS VIEW
  // =========================================================================
  function renderSettings() {
    applyTheme();
    const verBadge = $("appVersionBadge");
    if (verBadge) verBadge.textContent = `v${window.HEB.VERSION || "1.1.4"}`;

    const list = $("dataSourcesList");
    const allEnabled = window.HEB.DATA.DATA_SOURCES.every((d) => !!config.dataSources[d.id]);
    $("selectAllSourcesToggle").checked = allEnabled;

    list.innerHTML = window.HEB.DATA.DATA_SOURCES.map((ds) => {
      const on = !!config.dataSources[ds.id];
      return `
        <div class="toggle-row ${on ? "" : "is-off"}">
          <div>
            <div class="toggle-row-title">${escapeHtml(ds.name)}<span class="toggle-row-meta">${escapeHtml(ds.kind)}</span></div>
            <p class="toggle-row-desc">${escapeHtml(ds.desc)}</p>
          </div>
          <label class="switch" aria-label="Toggle ${escapeHtml(ds.name)}">
            <input type="checkbox" data-source-toggle="${escapeHtml(ds.id)}" ${on ? "checked" : ""}>
            <span class="switch-track"></span>
          </label>
        </div>
      `;
    }).join("");

    list.querySelectorAll("input[data-source-toggle]").forEach((cb) => {
      cb.addEventListener("change", () => {
        config.dataSources[cb.dataset.sourceToggle] = cb.checked;
        persist(true);
        renderSettings();
        updateSummaryPanel();
      });
    });
  }

  // =========================================================================
  // 6. EVENT WIRING & INIT
  // =========================================================================
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    $("quickThemeBtn").addEventListener("click", () => {
      config.theme = config.theme === "dark" ? "light" : "dark";
      persist(false);
      applyTheme();
    });

    $("modePostcodeBtn").addEventListener("click", () => {
      config.locationMode = "postcode";
      persist(true);
      renderBuilder();
    });
    $("modeTownBtn").addEventListener("click", () => {
      config.locationMode = "town";
      persist(true);
      renderBuilder();
    });
    $("locationInput").addEventListener("input", (e) => {
      config.locationQuery = e.target.value;
      persist(true);
      updateSummaryPanel();
    });
    $("locationInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") generateGuide();
    });
    const rotaBlockEl = $("rotaBlockInput");
    if (rotaBlockEl) {
      rotaBlockEl.addEventListener("input", (e) => {
        const clean = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
        if (e.target.value !== clean) e.target.value = clean;
        config.rotaBlockCode = clean;
        persist(false);
        if (guideData) renderGuidePreview();
      });
    }

    $("sectionsAllBtn").addEventListener("click", () => {
      window.HEB.DATA.SECTIONS.forEach((s) => { config.sections[s.id] = true; });
      persist(false);
      renderBuilder();
      if (guideData) refreshMissingForEnabledSections();
    });
    $("sectionsCoreBtn").addEventListener("click", () => {
      const core = new Set(["first10", "firstAid", "localDirectory", "hazards", "procedures"]);
      window.HEB.DATA.SECTIONS.forEach((s) => { config.sections[s.id] = core.has(s.id); });
      persist(false);
      renderBuilder();
      if (guideData) refreshMissingForEnabledSections();
    });
    $("sectionsResetOrderBtn").addEventListener("click", () => {
      config.sectionOrder = window.HEB.DATA.SECTIONS.map((s) => s.id);
      persist(false);
      renderBuilder();
      if (guideData) renderGuidePreview();
    });

    $("addLovedOneBtn").addEventListener("click", () => {
      config.lovedOnes.push({ id: "lv_" + Date.now() + "_" + Math.floor(Math.random() * 999), name: "", query: "" });
      persist(true);
      renderLovedOnesList();
      updateSummaryPanel();
    });
    $("includeDrivingToggle").addEventListener("change", (e) => {
      config.includeDrivingRoutes = e.target.checked;
      persist(true);
    });

    const privacyCb = $("privacyConsentCheckbox");
    if (privacyCb) {
      privacyCb.addEventListener("change", (e) => {
        config.privacyAcknowledged = !!e.target.checked;
        persist(false);
        if (config.privacyAcknowledged) {
          $("builderError").classList.add("hidden");
        }
        syncConsentUI();
      });
    }
    $("generateGuideBtn").addEventListener("click", () => generateGuide(false));
    $("generateGuideBottomBtn").addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      generateGuide(false);
    });
    $("openPreviewFromSummaryBtn").addEventListener("click", () => switchView("preview"));
    $("exportFromSummaryBtn").addEventListener("click", handlePdfExport);

    $("coverEnabledToggle").addEventListener("change", (e) => {
      config.cover.enabled = e.target.checked;
      persist(false);
      renderCoverStudio();
    });
    $("coverTitleInput").addEventListener("input", (e) => {
      config.cover.title = e.target.value;
      persist(false);
      renderLiveA4CoverPreview();
    });
    $("coverSubtitleInput").addEventListener("input", (e) => {
      config.cover.subtitle = e.target.value;
      persist(false);
      renderLiveA4CoverPreview();
    });

    document.querySelectorAll("button[data-graphic-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.cover.graphicMode = btn.dataset.graphicMode;
        persist(false);
        renderCoverStudio();
      });
    });

    document.querySelectorAll("button[data-logo-pos]").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.cover.logoPosition = btn.dataset.logoPos;
        persist(false);
        renderCoverStudio();
      });
    });

    $("logoSizeSlider").addEventListener("input", (e) => {
      config.cover.logoSizeMm = parseInt(e.target.value, 10) || 34;
      $("logoSizeValue").textContent = `${config.cover.logoSizeMm} mm`;
      const resetBtn = $("resetLogoSizeBtn");
      if (resetBtn) resetBtn.disabled = config.cover.logoSizeMm === 34;
      persist(false);
      renderLiveA4CoverPreview();
    });

    const resetLogoSizeBtn = $("resetLogoSizeBtn");
    if (resetLogoSizeBtn) {
      resetLogoSizeBtn.addEventListener("click", () => {
        config.cover.logoSizeMm = 34;
        $("logoSizeSlider").value = 34;
        $("logoSizeValue").textContent = "34 mm";
        resetLogoSizeBtn.disabled = true;
        persist(false);
        renderLiveA4CoverPreview();
      });
    }

    $("fullPageOpacitySlider").addEventListener("input", (e) => {
      config.cover.fullPageOpacity = parseInt(e.target.value, 10) || 18;
      $("fullPageOpacityValue").textContent = `${config.cover.fullPageOpacity}%`;
      const resetOpBtn = $("resetOpacityBtn");
      if (resetOpBtn) resetOpBtn.disabled = config.cover.fullPageOpacity === 18;
      persist(false);
      renderLiveA4CoverPreview();
    });

    const resetOpacityBtn = $("resetOpacityBtn");
    if (resetOpacityBtn) {
      resetOpacityBtn.addEventListener("click", () => {
        config.cover.fullPageOpacity = 18;
        $("fullPageOpacitySlider").value = 18;
        $("fullPageOpacityValue").textContent = "18%";
        resetOpacityBtn.disabled = true;
        persist(false);
        renderLiveA4CoverPreview();
      });
    }

    $("customGraphicUpload").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        alert("Cover image is too large (maximum 2 MB). Please choose a smaller PNG, JPG, or SVG.");
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        if (!window.HEB.STATE.isSafeImageDataUrl(result)) {
          alert("Unsupported image file. Please upload a valid PNG, JPG, or SVG image.");
          e.target.value = "";
          return;
        }
        config.cover.customImageDataUrl = result;
        config.cover.customImageName = file.name.slice(0, 18);
        if (config.cover.graphicMode === "fullpage") config.cover.fullPageGraphicId = "custom";
        else config.cover.logoGraphicId = "custom";
        const ok = persist(false);
        if (!ok) {
          alert("Image loaded for this session, but browser storage is full so it may not persist after reload. Try a smaller image.");
        }
        renderCoverStudio();
      };
      reader.readAsDataURL(file);
    });

    $("removeCustomGraphicBtn").addEventListener("click", () => {
      config.cover.customImageDataUrl = "";
      config.cover.customImageName = "";
      if (config.cover.logoGraphicId === "custom") config.cover.logoGraphicId = "logo-civic-shield";
      if (config.cover.fullPageGraphicId === "custom") config.cover.fullPageGraphicId = "full-topo-contours";
      const fileInp = $("customGraphicUpload");
      if (fileInp) fileInp.value = "";
      persist(false);
      renderCoverStudio();
    });

    document.querySelectorAll("button[data-page-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.pdf.pageSize = btn.dataset.pageSize === "a5" ? "a5" : "a4";
        persist(false);
        renderCoverStudio();
        updateSummaryPanel();
        if (guideData) renderGuidePreview();
      });
    });

    document.querySelectorAll("button[data-distance-unit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextUnit = btn.dataset.distanceUnit === "km" ? "km" : "mi";
        if (config.pdf.distanceUnit === nextUnit) return;
        config.pdf.distanceUnit = nextUnit;
        persist(false);
        renderCoverStudio();
        if (guideData) {
          renderGuidePreview();
          rerenderMapsForUnit();
        }
      });
    });

    document.querySelectorAll("button[data-notes-pages]").forEach((btn) => {
      btn.addEventListener("click", () => {
        config.pdf.blankNotesPages = parseInt(btn.dataset.notesPages, 10) || 0;
        persist(false);
        renderCoverStudio();
      });
    });

    document.querySelectorAll("button[data-notes-style]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.notesStyle;
        config.pdf.blankNotesStyle = ["lined", "grid", "blank"].includes(val) ? val : "lined";
        persist(false);
        renderCoverStudio();
      });
    });

    $("duplexMarginsToggle").addEventListener("change", (e) => {
      config.pdf.duplexMargins = e.target.checked;
      persist(false);
      renderLiveA4CoverPreview();
    });

    $("monochromeToggle").addEventListener("change", (e) => {
      config.pdf.monochrome = e.target.checked;
      persist(false);
      renderLiveA4CoverPreview();
    });

    $("includeDateToggle").addEventListener("change", (e) => {
      config.pdf.includeCreationDate = e.target.checked;
      persist(false);
      renderCoverStudio();
    });

    $("includeReviewDateToggle").addEventListener("change", (e) => {
      config.pdf.includeReviewDate = e.target.checked;
      persist(false);
      renderLiveA4CoverPreview();
    });

    $("includePageNumToggle").addEventListener("change", (e) => {
      config.pdf.includePageNumbers = e.target.checked;
      persist(false);
      renderCoverStudio();
    });

    $("includeCoverPageNumToggle").addEventListener("change", (e) => {
      config.pdf.includeCoverPageNumber = e.target.checked;
      persist(false);
      renderLiveA4CoverPreview();
    });

    $("studioExportPdfBtn").addEventListener("click", handlePdfExport);

    $("themeLightBtn").addEventListener("click", () => { config.theme = "light"; persist(false); applyTheme(); });
    $("themeDarkBtn").addEventListener("click", () => { config.theme = "dark"; persist(false); applyTheme(); });

    $("selectAllSourcesToggle").addEventListener("change", (e) => {
      const val = e.target.checked;
      window.HEB.DATA.DATA_SOURCES.forEach((ds) => { config.dataSources[ds.id] = val; });
      persist(true);
      renderSettings();
      updateSummaryPanel();
    });

    $("exportConfigBtn").addEventListener("click", () => window.HEB.STATE.exportConfigJson(config));
    $("importConfigInput").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        config = await window.HEB.STATE.importConfigJson(file);
        persist(true);
        applyTheme();
        renderBuilder();
        renderCoverStudio();
        renderSettings();
        alert("Configuration imported successfully.");
      } catch (err) {
        alert(err.message);
      }
      e.target.value = "";
    });

    $("clearAllDataBtn").addEventListener("click", () => {
      if (!confirm("Reset all saved locations, cover preferences, and settings on this browser?")) return;
      window.HEB.STATE.clearSavedConfig();
      config = window.HEB.STATE.createDefaultConfig();
      guideData = null;
      guideDirty = false;
      applyTheme();
      renderBuilder();
      renderCoverStudio();
      renderSettings();
    });

    // Privacy & data modal
    const privacyModal = $("privacyModal");
    if (privacyModal) {
      const openPrivacyModal = () => {
        if (typeof privacyModal.showModal === "function") {
          if (!privacyModal.open) privacyModal.showModal();
        } else {
          privacyModal.setAttribute("open", "");
        }
        const body = privacyModal.querySelector(".modal-body");
        if (body) body.scrollTop = 0;
      };
      const closePrivacyModal = () => {
        if (typeof privacyModal.close === "function") {
          if (privacyModal.open) privacyModal.close();
        } else {
          privacyModal.removeAttribute("open");
        }
      };

      document.querySelectorAll("[data-open-privacy]").forEach((btn) => {
        btn.addEventListener("click", openPrivacyModal);
      });
      const closeFooterBtn = $("closePrivacyModalFooterBtn");
      if (closeFooterBtn) closeFooterBtn.addEventListener("click", closePrivacyModal);
      privacyModal.addEventListener("click", (e) => {
        if (e.target === privacyModal) closePrivacyModal();
      });
      const manageBtn = $("privacyManageSourcesBtn");
      if (manageBtn) {
        manageBtn.addEventListener("click", () => {
          closePrivacyModal();
          switchView("settings");
          const sourcesList = $("dataSourcesList");
          if (sourcesList) sourcesList.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme();
    bindEvents();
    renderBuilder();
    renderCoverStudio();
    renderSettings();
  });
})();
