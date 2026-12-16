/* ==========================================================================
   High-DPI Canvas Map Renderer (Esri World Street / Topo + OSM Humanitarian)
   100% file:// compatible (Origin: null, empty Referer) with HTTP 200 verification
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  const TILE_SIZE = 256;

  function lonToTileX(lon, z) {
    return ((lon + 180) / 360) * Math.pow(2, z);
  }

  function latToTileY(lat, z) {
    const rad = (lat * Math.PI) / 180;
    return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, z);
  }

  function metersPerPixel(lat, z) {
    return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, z);
  }

  // Fetch tile with explicit HTTP 200 check so 403/429 error PNGs can NEVER be painted
  async function loadTileImage(z, x, y) {
    const urls = [
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`,
      `https://a.tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`
    ];

    for (const url of urls) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(url, { signal: controller.signal, mode: "cors" });
        clearTimeout(timer);
        if (!res.ok) continue;
        const ctype = (res.headers.get("content-type") || "").toLowerCase();
        if (!ctype.startsWith("image/")) continue;
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        const img = await new Promise((resolve) => {
          const el = new Image();
          el.onload = () => { URL.revokeObjectURL(objUrl); resolve(el); };
          el.onerror = () => { URL.revokeObjectURL(objUrl); resolve(null); };
          el.src = objUrl;
        });
        if (img) return img;
      } catch (_) {
        clearTimeout(timer);
      }
    }
    return null;
  }

  // Draw crisp technical graticule fallback if tiles disabled or offline
  function drawFallbackGrid(ctx, w, h) {
    ctx.fillStyle = "#f4f5f6";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#dfe3e8";
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 40; y < h; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.fillStyle = "#596370";
    ctx.font = "600 12px sans-serif";
    ctx.fillText("OFFLINE VECTOR GRID (ENABLE MAP TILES IN SETTINGS FOR BASEMAP)", 16, 24);
  }

  // Draw North Arrow & Scale Bar
  function drawMapFurniture(ctx, w, h, centerLat, zoom, subtitle, unit) {
    const isKm = unit === "km";
    ctx.strokeStyle = "#111418";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);

    // North Arrow (top-right)
    const nx = w - 34, ny = 36;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(nx - 18, ny - 22, 36, 44);
    ctx.strokeStyle = "#111418";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(nx - 18, ny - 22, 36, 44);
    ctx.beginPath();
    ctx.moveTo(nx, ny - 14);
    ctx.lineTo(nx + 7, ny + 4);
    ctx.lineTo(nx, ny);
    ctx.lineTo(nx - 7, ny + 4);
    ctx.closePath();
    ctx.fillStyle = "#c41e1a";
    ctx.fill();
    ctx.fillStyle = "#111418";
    ctx.font = "700 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", nx, ny + 17);
    ctx.textAlign = "left";

    // Scale Bar (bottom-left)
    const mpp = metersPerPixel(centerLat, zoom);
    const targetPx = 120;
    let barPx = 100;
    let scaleLabel = "";
    if (isKm) {
      const rawKm = (targetPx * mpp) / 1000;
      const niceKm = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((v) => v >= rawKm * 0.65) || 10;
      barPx = Math.round((niceKm * 1000) / mpp);
      scaleLabel = `${niceKm} km`;
    } else {
      const rawMiles = (targetPx * mpp) / 1609.34;
      const niceMiles = [0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50].find((v) => v >= rawMiles * 0.65) || 10;
      barPx = Math.round((niceMiles * 1609.34) / mpp);
      scaleLabel = `${niceMiles} mi`;
    }

    const bx = 14, by = h - 32;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(bx - 6, by - 14, Math.max(barPx + 22, 92), 34);
    ctx.strokeStyle = "#111418";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 6, by - 14, Math.max(barPx + 22, 92), 34);

    ctx.fillStyle = "#111418";
    ctx.fillRect(bx, by + 4, barPx, 5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(bx + barPx / 2, by + 5, barPx / 2 - 1, 3);
    ctx.fillStyle = "#111418";
    ctx.font = "700 11px sans-serif";
    ctx.fillText(scaleLabel, bx, by - 1);

    if (subtitle) {
      ctx.font = "600 10px sans-serif";
      const tw = ctx.measureText(subtitle).width + 16;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillRect(w - tw - 10, h - 26, tw, 18);
      ctx.fillStyle = "#3a4048";
      ctx.fillText(subtitle, w - tw - 2, h - 13);
    }
  }

  async function renderBaseMap(centerLat, centerLon, zoom, width, height, useTiles) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    const cx = lonToTileX(centerLon, zoom);
    const cy = latToTileY(centerLat, zoom);

    function project(lat, lon) {
      const tx = lonToTileX(lon, zoom);
      const ty = latToTileY(lat, zoom);
      return {
        x: width / 2 + (tx - cx) * TILE_SIZE,
        y: height / 2 + (ty - cy) * TILE_SIZE
      };
    }

    if (!useTiles) {
      drawFallbackGrid(ctx, width, height);
      return { canvas, ctx, project };
    }

    const halfCols = Math.ceil(width / TILE_SIZE / 2) + 1;
    const halfRows = Math.ceil(height / TILE_SIZE / 2) + 1;
    const baseTx = Math.floor(cx);
    const baseTy = Math.floor(cy);
    const maxTile = Math.pow(2, zoom);

    const tasks = [];
    for (let dx = -halfCols; dx <= halfCols; dx++) {
      for (let dy = -halfRows; dy <= halfRows; dy++) {
        const tx = ((baseTx + dx) % maxTile + maxTile) % maxTile;
        const ty = baseTy + dy;
        if (ty < 0 || ty >= maxTile) continue;
        const px = width / 2 + (baseTx + dx - cx) * TILE_SIZE;
        const py = height / 2 + (baseTy + dy - cy) * TILE_SIZE;
        tasks.push(loadTileImage(zoom, tx, ty).then((img) => ({ img, px, py })));
      }
    }

    const loaded = await Promise.all(tasks);
    const anyLoaded = loaded.some((t) => t.img !== null);

    if (!anyLoaded) {
      drawFallbackGrid(ctx, width, height);
    } else {
      ctx.fillStyle = "#eef0f2";
      ctx.fillRect(0, 0, width, height);
      for (const t of loaded) {
        if (t.img) ctx.drawImage(t.img, Math.floor(t.px), Math.floor(t.py), TILE_SIZE, TILE_SIZE);
      }
    }

    return { canvas, ctx, project };
  }

  function drawPin(ctx, x, y, colour, label) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    if (label) {
      ctx.font = "700 11px sans-serif";
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = "rgba(17,20,24,0.9)";
      ctx.fillRect(x + 10, y - 10, tw, 19);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, x + 15, y + 3);
    }
  }

  // 1. Local Street & Services Map
  async function renderLocalMap(home, localData, useTiles, unit) {
    const w = 960, h = 560, zoom = 14;
    const { canvas, ctx, project } = await renderBaseMap(home.lat, home.lon, zoom, w, h, useTiles);

    if (localData) {
      (localData.hospitals || []).slice(0, 3).forEach((p) => {
        const pt = project(p.lat, p.lon);
        drawPin(ctx, pt.x, pt.y, "#184e87", "H");
      });
      (localData.pharmacies || []).slice(0, 3).forEach((p) => {
        const pt = project(p.lat, p.lon);
        drawPin(ctx, pt.x, pt.y, "#146c43", "Rx");
      });
      (localData.waterSources || []).slice(0, 3).forEach((p) => {
        const pt = project(p.lat, p.lon);
        drawPin(ctx, pt.x, pt.y, "#0284c7", "W");
      });
    }

    const hp = project(home.lat, home.lon);
    drawPin(ctx, hp.x, hp.y, "#c41e1a", "HOME");

    drawMapFurniture(ctx, w, h, home.lat, zoom, "© Esri / OpenStreetMap contributors", unit);
    return canvas.toDataURL("image/png");
  }

  // 2. Wider 2-, 5-, and 10-Mile (or KM) Hazard & Distance Ring Map
  async function renderHazardRingMap(home, hazards, nuclearSites, weather, useTiles, unit) {
    const isKm = unit === "km";
    const w = 960, h = 560, zoom = isKm ? 11 : 10;
    const { canvas, ctx, project } = await renderBaseMap(home.lat, home.lon, zoom, w, h, useTiles);

    const hp = project(home.lat, home.lon);
    const mpp = metersPerPixel(home.lat, zoom);
    const metersPerUnit = isKm ? 1000 : 1609.34;
    const unitLabel = isKm ? "km" : "mi";

    [2, 5, 10].forEach((dist) => {
      const rPx = (dist * metersPerUnit) / mpp;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, rPx, 0, Math.PI * 2);
      ctx.strokeStyle = dist === 2 ? "#c41e1a" : "#111418";
      ctx.lineWidth = dist === 2 ? 2 : 1.4;
      ctx.setLineDash(dist === 10 ? [6, 4] : []);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillRect(hp.x + rPx - 20, hp.y - 9, 40, 16);
      ctx.fillStyle = "#111418";
      ctx.font = "700 10px sans-serif";
      ctx.fillText(`${dist} ${unitLabel}`, hp.x + rPx - 15, hp.y + 3);
    });

    (hazards || []).slice(0, 6).forEach((hz) => {
      const pt = project(hz.lat, hz.lon);
      drawPin(ctx, pt.x, pt.y, "#a65c00", "");
    });

    (nuclearSites || []).filter((n) => n.distMi <= 20).forEach((n) => {
      const pt = project(n.lat, n.lon);
      drawPin(ctx, pt.x, pt.y, "#111418", n.name);
    });

    drawPin(ctx, hp.x, hp.y, "#c41e1a", "HOME");

    if (weather && weather.prevailingWindFrom) {
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.fillRect(14, 14, 240, 32);
      ctx.strokeStyle = "#111418";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(14, 14, 240, 32);
      ctx.fillStyle = "#111418";
      ctx.font = "700 11px sans-serif";
      ctx.fillText(`PREVAILING WIND: ${weather.prevailingWindFrom} -> ${weather.prevailingWindToward}`, 22, 34);
    }

    drawMapFurniture(ctx, w, h, home.lat, zoom, isKm ? "2 / 5 / 10 KM RINGS · © Esri" : "2 / 5 / 10 MILE RINGS · © Esri", unit);
    return canvas.toDataURL("image/png");
  }

  // 3. Route Map (Walking / Driving to Loved One)
  async function renderRouteMap(home, dest, route, useTiles, unit) {
    const w = 960, h = 480;
    const coords = (route && route.coords && route.coords.length >= 2)
      ? route.coords
      : [[home.lon, home.lat], [dest.lon, dest.lat]];

    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const [lon, lat] of coords) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }

    const cLat = (minLat + maxLat) / 2;
    const cLon = (minLon + maxLon) / 2;

    let zoom = 14;
    for (let z = 15; z >= 5; z--) {
      const dx = Math.abs(lonToTileX(maxLon, z) - lonToTileX(minLon, z)) * TILE_SIZE;
      const dy = Math.abs(latToTileY(minLat, z) - latToTileY(maxLat, z)) * TILE_SIZE;
      if (dx < w * 0.76 && dy < h * 0.72) {
        zoom = z;
        break;
      }
    }

    const { canvas, ctx, project } = await renderBaseMap(cLat, cLon, zoom, w, h, useTiles);

    ctx.beginPath();
    coords.forEach(([lon, lat], i) => {
      const pt = project(lat, lon);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.strokeStyle = route.mode === "driving" ? "#111418" : "#184e87";
    ctx.lineWidth = 4;
    if (route.isFallback) ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    const hp = project(home.lat, home.lon);
    const dp = project(dest.lat, dest.lon);
    drawPin(ctx, hp.x, hp.y, "#c41e1a", "HOME");
    drawPin(ctx, dp.x, dp.y, "#146c43", dest.customName || "DESTINATION");

    const tag = route.mode === "driving" ? "DRIVING ROUTE · © Esri" : "WALKING ROUTE (NO MOTORWAYS) · © Esri";
    drawMapFurniture(ctx, w, h, cLat, zoom, tag, unit);
    return canvas.toDataURL("image/png");
  }

  window.HEB.MAPS = {
    renderLocalMap,
    renderHazardRingMap,
    renderRouteMap
  };
})();
