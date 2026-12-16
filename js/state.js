/* ==========================================================================
   Application State, Defaults, Schema Validation, LocalStorage & JSON I/O
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  const STORAGE_KEY = "uk_household_emergency_book_v1";

  const ALLOWED_LOGO_POSITIONS = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"];
  const ALLOWED_GRAPHIC_MODES = ["none", "logo", "fullpage"];
  const ALLOWED_PAGE_SIZES = ["a4", "a5"];
  const ALLOWED_NOTES_STYLES = ["lined", "grid", "blank"];
  const ALLOWED_DISTANCE_UNITS = ["mi", "km"];
  const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

  function isSafeImageDataUrl(url) {
    if (!url) return true;
    if (typeof url !== "string") return false;
    return SAFE_IMAGE_DATA_URL_RE.test(url.trim());
  }

  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function createDefaultConfig() {
    const sections = {};
    const sectionOrder = [];
    window.HEB.DATA.SECTIONS.forEach((s) => {
      sections[s.id] = true;
      sectionOrder.push(s.id);
    });

    const dataSources = {};
    window.HEB.DATA.DATA_SOURCES.forEach((ds) => { dataSources[ds.id] = true; });

    return {
      theme: "light",
      locationMode: "postcode", // "postcode" | "town"
      locationQuery: "",
      rotaBlockCode: "",
      privacyAcknowledged: false,
      sections,
      sectionOrder,
      includeDrivingRoutes: false,
      lovedOnes: [], // { id, name, query }
      dataSources,
      cover: {
        enabled: true,
        title: "Household Emergency Book",
        subtitle: "Local maps, critical numbers, first aid, and family routes. Keep where everyone can find it.",
        graphicMode: "logo", // "none" | "logo" | "fullpage"
        logoGraphicId: "logo-civic-shield",
        fullPageGraphicId: "full-topo-contours",
        logoPosition: "top-right", // top-left | top-center | top-right | bottom-left | bottom-center | bottom-right
        logoSizeMm: 34,
        fullPageOpacity: 18, // 5 - 45 (%)
        customImageDataUrl: "",
        customImageName: ""
      },
      pdf: {
        pageSize: "a4", // "a4" | "a5"
        distanceUnit: "mi", // "mi" | "km"
        duplexMargins: false,
        monochrome: false,
        blankNotesPages: 0, // 0 | 1 | 2
        blankNotesStyle: "lined", // "lined" | "grid" | "blank"
        includeCreationDate: true,
        includeReviewDate: true,
        includePageNumbers: true,
        includeCoverPageNumber: false
      }
    };
  }

  // Strictly merge only whitelisted keys from defaults (prevents prototype pollution & arbitrary key injection)
  function deepMerge(defaults, saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return defaults;
    const out = {};
    for (const k of Object.keys(defaults)) {
      const defVal = defaults[k];
      const savVal = Object.prototype.hasOwnProperty.call(saved, k) ? saved[k] : undefined;
      if (savVal === undefined) {
        out[k] = Array.isArray(defVal) ? defVal.slice() : (defVal && typeof defVal === "object" ? Object.assign({}, defVal) : defVal);
        continue;
      }
      if (defVal && typeof defVal === "object" && !Array.isArray(defVal)) {
        const nested = {};
        for (const nk of Object.keys(defVal)) {
          if (savVal && typeof savVal === "object" && Object.prototype.hasOwnProperty.call(savVal, nk) && savVal[nk] !== undefined) {
            nested[nk] = savVal[nk];
          } else {
            nested[nk] = defVal[nk];
          }
        }
        out[k] = nested;
      } else {
        out[k] = savVal;
      }
    }
    return out;
  }

  function migrateAndSanitizeConfig(merged, defaults) {
    // 1. Legacy migrations
    if (merged.cover && merged.cover.subtitle === "Local maps, critical numbers, first aid & family routes — keep where everyone can find it.") {
      merged.cover.subtitle = defaults.cover.subtitle;
    }
    const logoMap = {
      "swiss-shield": "logo-civic-shield",
      "compass-rose": "logo-compass-rose",
      "beacon-mark": "logo-signal-beacon",
      "home-shelter": "logo-shelter-mark"
    };
    const fullMap = {
      "topo-contours": "full-topo-contours",
      "swiss-grid": "full-compass-grid",
      "radial-rings": "full-british-coast",
      "uk-graticule": "full-moorland-ridge"
    };
    if (logoMap[merged.cover.logoGraphicId]) {
      merged.cover.logoGraphicId = logoMap[merged.cover.logoGraphicId];
    }
    if (fullMap[merged.cover.fullPageGraphicId]) {
      merged.cover.fullPageGraphicId = fullMap[merged.cover.fullPageGraphicId];
    }
    if (merged.cover && merged.cover.logoPosition === "center") {
      merged.cover.logoPosition = "bottom-center";
    }

    // 2. Strict type & security validation (S1, S2)
    merged.theme = merged.theme === "dark" ? "dark" : "light";
    merged.locationMode = merged.locationMode === "town" ? "town" : "postcode";
    merged.locationQuery = typeof merged.locationQuery === "string" ? merged.locationQuery.slice(0, 120) : "";
    merged.rotaBlockCode = typeof merged.rotaBlockCode === "string" ? merged.rotaBlockCode.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2) : "";
    merged.privacyAcknowledged = !!merged.privacyAcknowledged;
    merged.includeDrivingRoutes = !!merged.includeDrivingRoutes;

    // Sections booleans
    for (const k of Object.keys(defaults.sections)) {
      merged.sections[k] = !!merged.sections[k];
    }

    // Section order: preserve valid user order, append any new sections, deduplicate
    const validIds = new Set(defaults.sectionOrder);
    const rawOrder = Array.isArray(merged.sectionOrder) ? merged.sectionOrder : [];
    const cleanOrder = [];
    for (const id of rawOrder) {
      if (typeof id === "string" && validIds.has(id) && !cleanOrder.includes(id)) {
        cleanOrder.push(id);
      }
    }
    for (const id of defaults.sectionOrder) {
      if (!cleanOrder.includes(id)) cleanOrder.push(id);
    }
    merged.sectionOrder = cleanOrder;

    // Data sources booleans
    for (const k of Object.keys(defaults.dataSources)) {
      merged.dataSources[k] = !!merged.dataSources[k];
    }

    // Loved ones array validation
    if (!Array.isArray(merged.lovedOnes)) {
      merged.lovedOnes = [];
    } else {
      merged.lovedOnes = merged.lovedOnes
        .filter((x) => x && typeof x === "object")
        .slice(0, 20)
        .map((x, idx) => ({
          id: typeof x.id === "string" && x.id.trim() ? x.id.slice(0, 64) : `lv_${Date.now()}_${idx}`,
          name: typeof x.name === "string" ? x.name.slice(0, 80) : "",
          query: typeof x.query === "string" ? x.query.slice(0, 120) : ""
        }));
    }

    // Cover validation
    merged.cover.enabled = !!merged.cover.enabled;
    merged.cover.title = typeof merged.cover.title === "string" ? merged.cover.title.slice(0, 120) : defaults.cover.title;
    merged.cover.subtitle = typeof merged.cover.subtitle === "string" ? merged.cover.subtitle.slice(0, 240) : defaults.cover.subtitle;
    merged.cover.graphicMode = ALLOWED_GRAPHIC_MODES.includes(merged.cover.graphicMode) ? merged.cover.graphicMode : defaults.cover.graphicMode;
    merged.cover.logoPosition = ALLOWED_LOGO_POSITIONS.includes(merged.cover.logoPosition) ? merged.cover.logoPosition : defaults.cover.logoPosition;
    merged.cover.logoSizeMm = clampNumber(merged.cover.logoSizeMm, 18, 60, defaults.cover.logoSizeMm);
    merged.cover.fullPageOpacity = clampNumber(merged.cover.fullPageOpacity, 5, 45, defaults.cover.fullPageOpacity);
    merged.cover.logoGraphicId = typeof merged.cover.logoGraphicId === "string" ? merged.cover.logoGraphicId.slice(0, 64) : defaults.cover.logoGraphicId;
    merged.cover.fullPageGraphicId = typeof merged.cover.fullPageGraphicId === "string" ? merged.cover.fullPageGraphicId.slice(0, 64) : defaults.cover.fullPageGraphicId;
    merged.cover.customImageName = typeof merged.cover.customImageName === "string" ? merged.cover.customImageName.slice(0, 40) : "";

    if (!isSafeImageDataUrl(merged.cover.customImageDataUrl)) {
      merged.cover.customImageDataUrl = "";
      merged.cover.customImageName = "";
      if (merged.cover.logoGraphicId === "custom") merged.cover.logoGraphicId = defaults.cover.logoGraphicId;
      if (merged.cover.fullPageGraphicId === "custom") merged.cover.fullPageGraphicId = defaults.cover.fullPageGraphicId;
    }

    // PDF options validation
    merged.pdf.pageSize = ALLOWED_PAGE_SIZES.includes(merged.pdf.pageSize) ? merged.pdf.pageSize : "a4";
    merged.pdf.distanceUnit = ALLOWED_DISTANCE_UNITS.includes(merged.pdf.distanceUnit) ? merged.pdf.distanceUnit : "mi";
    merged.pdf.duplexMargins = !!merged.pdf.duplexMargins;
    merged.pdf.monochrome = !!merged.pdf.monochrome;
    merged.pdf.blankNotesPages = Math.round(clampNumber(merged.pdf.blankNotesPages, 0, 2, 0));
    merged.pdf.blankNotesStyle = ALLOWED_NOTES_STYLES.includes(merged.pdf.blankNotesStyle) ? merged.pdf.blankNotesStyle : "lined";
    merged.pdf.includeCreationDate = !!merged.pdf.includeCreationDate;
    merged.pdf.includeReviewDate = !!merged.pdf.includeReviewDate;
    merged.pdf.includePageNumbers = !!merged.pdf.includePageNumbers;
    merged.pdf.includeCoverPageNumber = !!merged.pdf.includeCoverPageNumber;

    return merged;
  }

  function loadConfig() {
    const defaults = createDefaultConfig();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      return migrateAndSanitizeConfig(deepMerge(defaults, JSON.parse(raw)), defaults);
    } catch (_) {
      return defaults;
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearSavedConfig() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function exportConfigJson(cfg) {
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `emergency-book-config-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importConfigJson(file) {
    return new Promise((resolve, reject) => {
      if (file && file.size > 4 * 1024 * 1024) {
        reject(new Error("Configuration file is too large (max 4 MB)."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            reject(new Error("Invalid JSON configuration file."));
            return;
          }
          const defaults = createDefaultConfig();
          resolve(migrateAndSanitizeConfig(deepMerge(defaults, parsed), defaults));
        } catch (_) {
          reject(new Error("Invalid JSON configuration file."));
        }
      };
      reader.onerror = () => reject(new Error("Could not read file."));
      reader.readAsText(file);
    });
  }

  window.HEB.STATE = {
    createDefaultConfig,
    loadConfig,
    saveConfig,
    clearSavedConfig,
    exportConfigJson,
    importConfigJson,
    isSafeImageDataUrl
  };
})();
