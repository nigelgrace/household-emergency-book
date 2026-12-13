/* ==========================================================================
   Print-Ready Cover Graphics & Technical Survival Diagrams
   Powered by Nano Banana generated high-contrast print artwork
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  const BUILTIN_LOGOS = [
    { id: "logo-civic-shield", name: "Civic Shield" },
    { id: "logo-compass-rose", name: "Compass Rose" },
    { id: "logo-signal-beacon", name: "Signal Beacon" },
    { id: "logo-shelter-mark", name: "Shelter Mark" }
  ];

  const BUILTIN_FULLPAGE = [
    { id: "full-topo-contours", name: "Topo Contours" },
    { id: "full-compass-grid", name: "Compass Grid" },
    { id: "full-british-coast", name: "British Coast" },
    { id: "full-moorland-ridge", name: "Moorland Ridge" }
  ];

  function getAssetDataUrl(id) {
    const assets = window.HEB.GENERATED_ASSETS || {};
    return assets[id] || "";
  }

  function getDiagramDataUrl(kind) {
    return getAssetDataUrl(kind === "rain-tarp" ? "diagram-rain-tarp" : "diagram-water-filter");
  }

  // Convert any image data URL into a clean opacity-baked PNG/JPEG data URL for jsPDF
  function rasterizeImageToPng(dataUrl, width, height, opacity) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        // Paint crisp white paper base so semi-transparent full-page art composites cleanly
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = typeof opacity === "number" ? opacity : 1;

        if (width === height) {
          const scale = Math.min(width / img.width, height / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
        } else {
          const scale = Math.max(width / img.width, height / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
        }
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      };
      img.onerror = (err) => reject(err);
      img.src = dataUrl;
    });
  }

  function getGraphicDataUrl(mode, graphicId, customDataUrl) {
    if (graphicId === "custom" && customDataUrl) {
      return customDataUrl;
    }
    const list = mode === "fullpage" ? BUILTIN_FULLPAGE : BUILTIN_LOGOS;
    const match = list.find((g) => g.id === graphicId) || list[0];
    return getAssetDataUrl(match.id);
  }

  window.HEB.GRAPHICS = {
    BUILTIN_LOGOS,
    BUILTIN_FULLPAGE,
    getAssetDataUrl,
    getDiagramDataUrl,
    rasterizeImageToPng,
    getGraphicDataUrl
  };
})();
