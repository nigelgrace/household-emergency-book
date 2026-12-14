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

  function applyGreyscaleToCanvas(ctx, width, height) {
    try {
      const imgData = ctx.getImageData(0, 0, width, height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        d[i] = lum;
        d[i + 1] = lum;
        d[i + 2] = lum;
      }
      ctx.putImageData(imgData, 0, 0);
    } catch (_) {}
  }

  // Convert any image data URL into a clean opacity-baked JPEG data URL for jsPDF (optional monochrome)
  function rasterizeImageToPng(dataUrl, width, height, opacity, monochrome) {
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
        if (monochrome) applyGreyscaleToCanvas(ctx, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      };
      img.onerror = (err) => reject(err);
      img.src = dataUrl;
    });
  }

  // Convert an existing map or diagram data URL to high-contrast greyscale for ink-saver monochrome PDFs
  function toGreyscaleDataUrl(dataUrl, format) {
    if (!dataUrl) return Promise.resolve("");
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width || 960;
        canvas.height = img.naturalHeight || img.height || 560;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        applyGreyscaleToCanvas(ctx, canvas.width, canvas.height);
        resolve(canvas.toDataURL(format === "JPEG" ? "image/jpeg" : "image/png", 0.92));
      };
      img.onerror = () => resolve(dataUrl);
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
    toGreyscaleDataUrl,
    getGraphicDataUrl
  };
})();
