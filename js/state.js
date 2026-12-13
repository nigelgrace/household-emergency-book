/* ==========================================================================
   Application State, Defaults, LocalStorage Auto-Save & JSON Import/Export
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  const STORAGE_KEY = "uk_household_emergency_book_v1";

  function createDefaultConfig() {
    const sections = {};
    window.HEB.DATA.SECTIONS.forEach((s) => { sections[s.id] = true; });

    const dataSources = {};
    window.HEB.DATA.DATA_SOURCES.forEach((ds) => { dataSources[ds.id] = true; });

    return {
      theme: "light",
      locationMode: "postcode", // "postcode" | "town"
      locationQuery: "",
      sections,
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
        logoPosition: "top-right", // top-left | top-center | top-right | center | bottom-left | bottom-right
        logoSizeMm: 34,
        fullPageOpacity: 18, // 5 - 45 (%)
        customImageDataUrl: "",
        customImageName: ""
      },
      pdf: {
        includeCreationDate: true,
        includePageNumbers: true,
        includeCoverPageNumber: false
      }
    };
  }

  function deepMerge(defaults, saved) {
    if (!saved || typeof saved !== "object") return defaults;
    const out = Object.assign({}, defaults);
    for (const k of Object.keys(defaults)) {
      if (saved[k] === undefined) continue;
      if (defaults[k] && typeof defaults[k] === "object" && !Array.isArray(defaults[k])) {
        out[k] = Object.assign({}, defaults[k], saved[k]);
      } else {
        out[k] = saved[k];
      }
    }
    return out;
  }

  function migrateConfig(merged, defaults) {
    // Migrate legacy subtitle with em-dash
    if (merged.cover && merged.cover.subtitle === "Local maps, critical numbers, first aid & family routes — keep where everyone can find it.") {
      merged.cover.subtitle = defaults.cover.subtitle;
    }
    // Migrate legacy SVG graphic IDs to Nano Banana artwork IDs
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
    if (merged.cover && logoMap[merged.cover.logoGraphicId]) {
      merged.cover.logoGraphicId = logoMap[merged.cover.logoGraphicId];
    }
    if (merged.cover && fullMap[merged.cover.fullPageGraphicId]) {
      merged.cover.fullPageGraphicId = fullMap[merged.cover.fullPageGraphicId];
    }
    return merged;
  }

  function loadConfig() {
    const defaults = createDefaultConfig();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      return migrateConfig(deepMerge(defaults, JSON.parse(raw)), defaults);
    } catch (_) {
      return defaults;
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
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
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          const defaults = createDefaultConfig();
          resolve(migrateConfig(deepMerge(defaults, parsed), defaults));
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
    importConfigJson
  };
})();
