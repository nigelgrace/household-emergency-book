/* ==========================================================================
   UK Public Data Services (No Login, No API Keys)
   Handles: Postcodes.io, NESO Carbon Intensity (DNO), Nominatim/Photon,
   Overpass (with auto-retry), Data.police.uk, Open-Meteo, EA Flood
   Monitoring (with auto-retry), OSRM Routing, & ONR Proximity
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 12000);
    return fetch(url, Object.assign({}, options || {}, { signal: controller.signal }))
      .finally(() => clearTimeout(timer));
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function kmToMiles(km) {
    return km * 0.621371;
  }

  function bearingDeg(lat1, lon1, lat2, lon2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const toDeg = (r) => (r * 180) / Math.PI;
    const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
    const x =
      Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  function degToCompass(deg) {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(((deg % 360) / 45)) % 8];
  }

  // Resolve a UK postcode or city/town centre
  async function resolveUkLocation(rawQuery, forcedMode, enabledSources) {
    const q = (rawQuery || "").trim();
    if (!q) throw new Error("Please enter a UK postcode or town/city.");

    const looksPostcode = forcedMode === "postcode" || (forcedMode !== "town" && UK_POSTCODE_RE.test(q));

    if (looksPostcode && enabledSources.postcodesIo) {
      const cleaned = q.replace(/\s+/g, "").toUpperCase();
      const res = await fetchWithTimeout(`https://api.postcodes.io/postcodes/${encodeURIComponent(cleaned)}`, {}, 9000);
      if (res.ok) {
        const json = await res.json();
        if (json && json.result) {
          const r = json.result;
          return {
            query: q,
            label: `${r.postcode}, ${r.admin_district || r.parish || r.region || "United Kingdom"}`,
            postcode: r.postcode,
            town: r.parish || r.admin_ward || r.admin_district || "",
            ward: r.admin_ward || "",
            council: r.admin_district || r.admin_county || "",
            region: r.region || r.country || "",
            country: r.country || "England",
            nhsHa: r.nhs_ha || "",
            pfa: r.pfa || "",
            lat: r.latitude,
            lon: r.longitude,
            isTownCentre: false,
            source: "Postcodes.io"
          };
        }
      }
      if (forcedMode === "postcode") {
        throw new Error(`Postcode "${q}" was not found. Check the postcode or switch to "City or town" mode.`);
      }
    }

    if (!enabledSources.nominatim) {
      throw new Error("OpenStreetMap Nominatim is disabled in Settings. Enable it (or Postcodes.io) to look up locations.");
    }

    let lat = null, lon = null, displayName = q, townName = q;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=gb&addressdetails=1&limit=1&q=${encodeURIComponent(q + ", United Kingdom")}`;
      const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 9000);
      if (res.ok) {
        const arr = await res.json();
        if (arr && arr.length > 0) {
          lat = parseFloat(arr[0].lat);
          lon = parseFloat(arr[0].lon);
          const addr = arr[0].address || {};
          townName = addr.city || addr.town || addr.village || addr.municipality || q;
          displayName = `${townName} (Town/City Centre)`;
        }
      }
    } catch (_) {}

    if (lat === null) {
      const pUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q + " United Kingdom")}&limit=3`;
      const pRes = await fetchWithTimeout(pUrl, {}, 9000);
      if (pRes.ok) {
        const pJson = await pRes.json();
        const feat = (pJson.features || []).find((f) => (f.properties.countrycode || "").toUpperCase() === "GB") || (pJson.features || [])[0];
        if (feat) {
          lon = feat.geometry.coordinates[0];
          lat = feat.geometry.coordinates[1];
          townName = feat.properties.name || q;
          displayName = `${townName} (Town/City Centre)`;
        }
      }
    }

    if (lat === null || lon === null) {
      throw new Error(`Could not locate "${q}" in the UK. Please check the spelling.`);
    }

    let council = "", region = "", country = "England", nhsHa = "", nearestPostcode = "", ward = "", pfa = "";
    if (enabledSources.postcodesIo) {
      try {
        const rRes = await fetchWithTimeout(`https://api.postcodes.io/postcodes?lon=${lon}&lat=${lat}&limit=1`, {}, 6000);
        if (rRes.ok) {
          const rJson = await rRes.json();
          if (rJson && rJson.result && rJson.result[0]) {
            const r = rJson.result[0];
            council = r.admin_district || r.admin_county || "";
            region = r.region || r.country || "";
            country = r.country || "England";
            nhsHa = r.nhs_ha || "";
            nearestPostcode = r.postcode || "";
            ward = r.admin_ward || "";
            pfa = r.pfa || "";
          }
        }
      } catch (_) {}
    }

    return {
      query: q,
      label: displayName,
      postcode: nearestPostcode ? `${nearestPostcode} (centre)` : "",
      town: townName,
      ward,
      council: council || townName,
      region,
      country,
      nhsHa,
      pfa,
      lat,
      lon,
      isTownCentre: true,
      source: "OSM Nominatim"
    };
  }

  // Internal helper: race distinct Overpass mirrors and abort losing requests once fastest responds
  async function runOverpassQuery(query, timeoutMs) {
    const endpoints = [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://overpass.private.coffee/api/interpreter"
    ];

    const controllers = endpoints.map(() => new AbortController());
    const timers = [];

    const attempts = endpoints.map((ep, idx) => {
      const controller = controllers[idx];
      const timer = setTimeout(() => controller.abort(), timeoutMs || 12000);
      timers.push(timer);
      return fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: "data=" + encodeURIComponent(query),
        signal: controller.signal
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((json) => {
          if (!json || !Array.isArray(json.elements)) throw new Error("Bad JSON");
          return json;
        })
        .finally(() => clearTimeout(timer));
    });

    try {
      return await Promise.any(attempts);
    } finally {
      timers.forEach((t) => clearTimeout(t));
      controllers.forEach((c) => c.abort());
    }
  }

  // Lightweight Photon OSM fallback when public Overpass servers are overloaded
  async function fetchPhotonLocalFallback(lat, lon) {
    const queries = [
      { key: "hospitals", q: "hospital", maxMi: 14, limit: 4 },
      { key: "gps", q: "medical centre", maxMi: 6, limit: 4 },
      { key: "pharmacies", q: "pharmacy", maxMi: 5, limit: 4 },
      { key: "policeStations", q: "police station", maxMi: 10, limit: 2 },
      { key: "fireStations", q: "fire station", maxMi: 10, limit: 2 }
    ];
    const buckets = { hospitals: [], gps: [], pharmacies: [], policeStations: [], fireStations: [], waterSources: [], hazards: [] };

    await Promise.allSettled(queries.map(async (cfg) => {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(cfg.q)}&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&limit=${cfg.limit}`;
      const res = await fetchWithTimeout(url, {}, 7000);
      if (!res.ok) return;
      const json = await res.json();
      const seen = new Set();
      for (const f of (json.features || [])) {
        const p = f.properties || {};
        if ((p.countrycode || "").toUpperCase() !== "GB") continue;
        const [elLon, elLat] = f.geometry.coordinates;
        const distKm = haversineKm(lat, lon, elLat, elLon);
        const distMi = kmToMiles(distKm);
        if (distMi > cfg.maxMi) continue;
        const name = p.name || cfg.q;
        if (seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const addr = [p.street, p.city || p.district, p.postcode].filter(Boolean).join(", ");
        buckets[cfg.key].push({
          name,
          phone: "",
          openingHours: "",
          address: addr,
          emergency: cfg.key === "hospitals" && /hospital|infirmary/i.test(name),
          lat: elLat,
          lon: elLon,
          distKm,
          distMi,
          compass: degToCompass(bearingDeg(lat, lon, elLat, elLon))
        });
      }
      buckets[cfg.key].sort((a, b) => a.distKm - b.distKm);
    }));

    const total = buckets.hospitals.length + buckets.gps.length + buckets.pharmacies.length + buckets.policeStations.length + buckets.fireStations.length;
    if (total === 0) throw new Error("No local services found.");
    return buckets;
  }

  // OpenStreetMap Overpass API: exact-tag bbox query + compact retry + Photon fallback
  async function fetchOverpassLocalData(lat, lon) {
    const bboxFull = `${(lat - 0.065).toFixed(4)},${(lon - 0.10).toFixed(4)},${(lat + 0.065).toFixed(4)},${(lon + 0.10).toFixed(4)}`;
    const queryFull = `[out:json][timeout:18][bbox:${bboxFull}];(nwr["amenity"="hospital"];nwr["amenity"="doctors"];nwr["amenity"="pharmacy"];nwr["amenity"="police"];nwr["amenity"="fire_station"];node["amenity"="drinking_water"];node["natural"="spring"];way["waterway"="river"]["name"];way["waterway"="canal"]["name"];nwr["power"="plant"];nwr["industrial"="chemical"];nwr["industrial"="oil"];);out center 140;`;

    let data = null;
    try {
      data = await runOverpassQuery(queryFull, 16000);
    } catch (_) {
      try {
        const bboxCore = `${(lat - 0.045).toFixed(4)},${(lon - 0.07).toFixed(4)},${(lat + 0.045).toFixed(4)},${(lon + 0.07).toFixed(4)}`;
        const queryCore = `[out:json][timeout:14][bbox:${bboxCore}];(nwr["amenity"="hospital"];nwr["amenity"="doctors"];nwr["amenity"="pharmacy"];nwr["amenity"="police"];nwr["amenity"="fire_station"];way["waterway"="river"]["name"];);out center 90;`;
        data = await runOverpassQuery(queryCore, 14000);
      } catch (__) {
        return fetchPhotonLocalFallback(lat, lon);
      }
    }

    const buckets = {
      hospitals: [],
      gps: [],
      pharmacies: [],
      policeStations: [],
      fireStations: [],
      waterSources: [],
      hazards: []
    };

    const seen = new Set();

    for (const el of data.elements) {
      const tags = el.tags || {};
      const elLat = el.lat !== undefined ? el.lat : el.center && el.center.lat;
      const elLon = el.lon !== undefined ? el.lon : el.center && el.center.lon;
      if (elLat === undefined || elLon === undefined) continue;

      const distKm = haversineKm(lat, lon, elLat, elLon);
      const distMi = kmToMiles(distKm);
      const brg = bearingDeg(lat, lon, elLat, elLon);
      const compass = degToCompass(brg);

      const addressParts = [tags["addr:housenumber"], tags["addr:street"], tags["addr:city"], tags["addr:postcode"]].filter(Boolean);
      const item = {
        name: tags.name || tags.operator || "",
        phone: tags.phone || tags["contact:phone"] || "",
        openingHours: tags.opening_hours || "",
        address: addressParts.join(", "),
        emergency: tags.emergency === "yes",
        lat: elLat,
        lon: elLon,
        distKm,
        distMi,
        compass,
        tags
      };

      const dedupKey = (cat) => `${cat}:${(item.name || "unnamed").toLowerCase().trim()}`;

      if (tags.amenity === "hospital") {
        if (!item.name) item.name = "Hospital";
        if (!seen.has(dedupKey("h"))) { seen.add(dedupKey("h")); buckets.hospitals.push(item); }
      } else if (tags.amenity === "doctors") {
        if (!item.name) continue;
        if (!seen.has(dedupKey("gp"))) { seen.add(dedupKey("gp")); buckets.gps.push(item); }
      } else if (tags.amenity === "pharmacy") {
        if (!item.name) item.name = "Pharmacy";
        if (!seen.has(dedupKey("ph"))) { seen.add(dedupKey("ph")); buckets.pharmacies.push(item); }
      } else if (tags.amenity === "police") {
        if (!item.name) item.name = "Police Station";
        if (!seen.has(dedupKey("po"))) { seen.add(dedupKey("po")); buckets.policeStations.push(item); }
      } else if (tags.amenity === "fire_station") {
        if (!item.name) item.name = "Fire Station";
        if (!seen.has(dedupKey("fi"))) { seen.add(dedupKey("fi")); buckets.fireStations.push(item); }
      } else if (tags.amenity === "drinking_water" || tags.natural === "spring" || tags.waterway) {
        item.kind = tags.amenity === "drinking_water"
          ? "Public Drinking Tap"
          : tags.natural === "spring"
            ? "Natural Spring"
            : tags.waterway === "canal"
              ? "Canal (Filter & Boil)"
              : "River (Filter & Boil)";
        if (!item.name) item.name = item.kind;
        if (!seen.has(dedupKey("w"))) { seen.add(dedupKey("w")); buckets.waterSources.push(item); }
      } else if (tags.power === "plant" || tags.industrial) {
        item.kind = tags.power === "plant"
          ? `Power Plant (${tags["plant:source"] || "industrial"})`
          : `Industrial (${tags.industrial})`;
        if (!item.name) item.name = item.kind;
        if (!seen.has(dedupKey("hz"))) { seen.add(dedupKey("hz")); buckets.hazards.push(item); }
      }
    }

    const byDist = (a, b) => a.distKm - b.distKm;
    buckets.hospitals.sort((a, b) => {
      if (a.emergency !== b.emergency && Math.abs(a.distKm - b.distKm) < 12) return a.emergency ? -1 : 1;
      return a.distKm - b.distKm;
    });
    buckets.gps.sort(byDist);
    buckets.pharmacies.sort(byDist);
    buckets.policeStations.sort(byDist);
    buckets.fireStations.sort(byDist);
    buckets.waterSources.sort(byDist);
    buckets.hazards.sort(byDist);

    return {
      hospitals: buckets.hospitals.slice(0, 5),
      gps: buckets.gps.slice(0, 5),
      pharmacies: buckets.pharmacies.slice(0, 5),
      policeStations: buckets.policeStations.slice(0, 3),
      fireStations: buckets.fireStations.slice(0, 3),
      waterSources: buckets.waterSources.slice(0, 6),
      hazards: buckets.hazards.slice(0, 8)
    };
  }

  // Data.police.uk neighbourhood team (with CORS-safe Postcodes.io Police Force Area fallback)
  function formatPoliceForceName(rawPfa, country) {
    const val = (rawPfa || "").trim();
    if (!val) {
      if (/scotland/i.test(country || "")) return "Police Scotland";
      if (/northern ireland/i.test(country || "")) return "Police Service of Northern Ireland";
      return "";
    }
    if (/^scotland$/i.test(val)) return "Police Scotland";
    if (/^northern ireland$/i.test(val)) return "Police Service of Northern Ireland";
    if (/police|constabulary/i.test(val)) return val;
    return `${val} Police`;
  }

  async function fetchPoliceNeighbourhood(lat, lon, home) {
    try {
      const locRes = await fetchWithTimeout(`https://data.police.uk/api/locate-neighbourhood?q=${lat},${lon}`, {}, 7000);
      if (locRes.ok) {
        const loc = await locRes.json();
        if (loc && loc.force && loc.neighbourhood) {
          let detail = null;
          try {
            const detRes = await fetchWithTimeout(`https://data.police.uk/api/${loc.force}/${loc.neighbourhood}`, {}, 6000);
            if (detRes.ok) detail = await detRes.json();
          } catch (_) {}

          return {
            forceId: loc.force,
            forceName: loc.force.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            neighbourhoodId: loc.neighbourhood,
            teamName: (detail && detail.name) || loc.neighbourhood,
            url: (detail && detail.url_force) || `https://www.police.uk/pu/your-area/${loc.force}/${loc.neighbourhood}/`,
            telephone: (detail && detail.contact_details && detail.contact_details.telephone) || "101 (non-emergency) / 999 (emergency)",
            source: "Data.police.uk"
          };
        }
      }
    } catch (_) {
      // Data.police.uk does not always send CORS headers for hosted static sites; fall back to Postcodes.io PFA.
    }

    let pfa = (home && home.pfa) || "";
    let ward = (home && home.ward) || "";
    let country = (home && home.country) || "";

    if (!pfa) {
      try {
        const rRes = await fetchWithTimeout(`https://api.postcodes.io/postcodes?lon=${lon}&lat=${lat}&limit=1`, {}, 6000);
        if (rRes.ok) {
          const rJson = await rRes.json();
          const r = rJson && rJson.result && rJson.result[0];
          if (r) {
            pfa = r.pfa || "";
            if (!ward) ward = r.admin_ward || "";
            if (!country) country = r.country || "";
          }
        }
      } catch (_) {}
    }

    const forceName = formatPoliceForceName(pfa, country);
    if (!forceName) {
      throw new Error("Police.uk lookup unavailable for this location.");
    }

    const areaLabel = ward || (home && (home.town || home.council)) || "";
    let url = "https://www.police.uk/";
    if (/scotland/i.test(forceName)) url = "https://www.scotland.police.uk/";
    else if (/northern ireland/i.test(forceName)) url = "https://www.psni.police.uk/";

    return {
      forceId: forceName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      forceName,
      neighbourhoodId: "",
      teamName: areaLabel ? `${areaLabel} local policing` : "Local neighbourhood policing",
      url,
      telephone: "101 (non-emergency) / 999 (emergency)",
      source: "Postcodes.io"
    };
  }

  // Open-Meteo: Prevailing wind + 10-year severe weather archive
  async function fetchWeatherAndHistory(lat, lon) {
    const end = new Date();
    end.setDate(end.getDate() - 5);
    const start = new Date(end);
    start.setFullYear(start.getFullYear() - 10);
    const fmt = (d) => d.toISOString().slice(0, 10);

    const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start_date=${fmt(start)}&end_date=${fmt(end)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_direction_10m_dominant&timezone=Europe%2FLondon`;

    const res = await fetchWithTimeout(archiveUrl, {}, 12000);
    if (!res.ok) throw new Error("Open-Meteo archive unavailable.");
    const json = await res.json();
    const d = json.daily || {};
    const times = d.time || [];
    if (!times.length) throw new Error("No historical weather data returned.");

    let maxTemp = null, maxTempDate = "";
    let minTemp = null, minTempDate = "";
    let maxRain = 0, maxRainDate = "";
    let maxWindKmh = 0, maxWindDate = "";
    let totalRain = 0, frostDays = 0, hotDays = 0;
    let sinSum = 0, cosSum = 0, windCount = 0;

    for (let i = 0; i < times.length; i++) {
      const tmax = d.temperature_2m_max[i];
      const tmin = d.temperature_2m_min[i];
      const rain = d.precipitation_sum[i];
      const wind = d.wind_speed_10m_max[i];
      const wdir = d.wind_direction_10m_dominant[i];

      if (typeof tmax === "number") {
        if (maxTemp === null || tmax > maxTemp) { maxTemp = tmax; maxTempDate = times[i]; }
        if (tmax >= 30) hotDays++;
      }
      if (typeof tmin === "number") {
        if (minTemp === null || tmin < minTemp) { minTemp = tmin; minTempDate = times[i]; }
        if (tmin <= 0) frostDays++;
      }
      if (typeof rain === "number") {
        totalRain += rain;
        if (rain > maxRain) { maxRain = rain; maxRainDate = times[i]; }
      }
      if (typeof wind === "number" && wind > maxWindKmh) {
        maxWindKmh = wind;
        maxWindDate = times[i];
      }
      if (typeof wdir === "number") {
        const rad = (wdir * Math.PI) / 180;
        sinSum += Math.sin(rad);
        cosSum += Math.cos(rad);
        windCount++;
      }
    }

    const yearsCovered = Math.max(1, times.length / 365.25);
    const prevailingDeg = windCount > 0 ? ((Math.atan2(sinSum, cosSum) * 180) / Math.PI + 360) % 360 : 225;
    const prevailingCompass = degToCompass(prevailingDeg);
    const blowsTowardCompass = degToCompass((prevailingDeg + 180) % 360);

    return {
      periodStart: fmt(start),
      periodEnd: fmt(end),
      maxTempC: maxTemp !== null ? maxTemp.toFixed(1) : "N/A",
      maxTempDate: maxTempDate || "-",
      minTempC: minTemp !== null ? minTemp.toFixed(1) : "N/A",
      minTempDate: minTempDate || "-",
      maxRainMm: maxRain.toFixed(1),
      maxRainDate: maxRainDate || "-",
      maxWindMph: (maxWindKmh * 0.621371).toFixed(0),
      maxWindDate: maxWindDate || "-",
      avgAnnualRainMm: Math.round(totalRain / yearsCovered),
      avgFrostDaysPerYear: Math.round(frostDays / yearsCovered),
      hotDays30CIn10Yrs: hotDays,
      prevailingWindDeg: Math.round(prevailingDeg),
      prevailingWindFrom: prevailingCompass,
      prevailingWindToward: blowsTowardCompass
    };
  }

  // Environment Agency Flood Monitoring (England — 12s timeout + Promise.allSettled + automatic retry)
  // Plus nation-specific portal & phone details for Scotland (SEPA), Wales (NRW), and Northern Ireland (DfI)
  async function fetchEaFloodData(lat, lon, country) {
    const portals = (window.HEB.DATA && window.HEB.DATA.UK_FLOOD_PORTALS) || {};
    if (country && !country.toLowerCase().includes("england")) {
      const cLower = country.toLowerCase();
      const nationKey = cLower.includes("scotland")
        ? "Scotland"
        : cLower.includes("wales")
          ? "Wales"
          : cLower.includes("northern ireland")
            ? "Northern Ireland"
            : null;
      const portal = nationKey ? portals[nationKey] : null;
      return {
        status: "outside-england",
        authority: portal ? portal.authority : `${country} Flood Authority`,
        phone: portal ? portal.phone : "0345 988 1188",
        portalUrl: portal ? portal.url : "",
        portalLabel: portal ? portal.label : "",
        activeAlerts: [],
        stations: [],
        note: portal
          ? `Live Environment Agency gauge API covers England. For ${nationKey}, check ${portal.authority} live warnings at ${portal.label} or call ${portal.phone} (24/7).`
          : `Live Environment Agency gauge data covers England. For ${country}, call your regional Floodline (listed in the Local Directory).`
      };
    }

    const alertsUrl = `https://environment.data.gov.uk/flood-monitoring/id/floods?lat=${lat.toFixed(4)}&long=${lon.toFixed(4)}&dist=12`;
    const stationsUrl = `https://environment.data.gov.uk/flood-monitoring/id/stations?lat=${lat.toFixed(4)}&long=${lon.toFixed(4)}&dist=10&_limit=6`;

    async function attemptFetch() {
      const [aRes, sRes] = await Promise.allSettled([
        fetchWithTimeout(alertsUrl, { headers: { Accept: "application/json" } }, 12000).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
        fetchWithTimeout(stationsUrl, { headers: { Accept: "application/json" } }, 12000).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      ]);

      const alertsOk = aRes.status === "fulfilled";
      const stationsOk = sRes.status === "fulfilled";
      if (!alertsOk && !stationsOk) {
        throw new Error("EA Flood API unreachable");
      }

      const activeAlerts = (alertsOk && aRes.value && aRes.value.items ? aRes.value.items : []).slice(0, 5).map((a) => ({
        severity: a.severity || "Flood Alert",
        description: a.description || a.eaAreaName || "Local flood area",
        message: a.message || ""
      }));

      const stations = (stationsOk && sRes.value && sRes.value.items ? sRes.value.items : []).slice(0, 5).map((s) => {
        const dKm = s.lat && s.long ? haversineKm(lat, lon, s.lat, s.long) : null;
        return {
          label: s.label || "Monitoring Station",
          riverName: s.riverName || "",
          town: s.town || "",
          distKm: dKm !== null ? dKm.toFixed(1) : "",
          distMi: dKm !== null ? kmToMiles(dKm).toFixed(1) : ""
        };
      });

      return {
        status: "live",
        radiusKm: 10,
        activeAlerts,
        stations,
        note: `Live Environment Agency flood monitoring checked: ${activeAlerts.length} active alert(s) and ${stations.length} nearby river/sea gauge(s) within 10 km (6.2 miles).`
      };
    }

    try {
      return await attemptFetch();
    } catch (_) {
      // Automatic retry once after short 800ms pause
      await new Promise((r) => setTimeout(r, 800));
      try {
        return await attemptFetch();
      } catch (__) {
        return {
          status: "fallback",
          activeAlerts: [],
          stations: [],
          note: "Environment Agency flood API did not respond after retry. Check Floodline on 0345 988 1188 or check-for-flooding.service.gov.uk."
        };
      }
    }
  }

  // ONR Nuclear Sites Proximity + Prevailing Wind Relationship
  function computeNearbyNuclearSites(lat, lon, prevailingWindFrom) {
    const sites = window.HEB.DATA.ONR_NUCLEAR_SITES.map((s) => {
      const distKm = haversineKm(lat, lon, s.lat, s.lon);
      const distMi = kmToMiles(distKm);
      const brg = bearingDeg(lat, lon, s.lat, s.lon);
      const compass = degToCompass(brg);
      const downwindNote = prevailingWindFrom && compass === prevailingWindFrom
        ? "Home is frequently downwind"
        : "Not on primary prevailing-wind axis";
      return Object.assign({}, s, { distKm, distMi, compass, downwindNote });
    }).sort((a, b) => a.distKm - b.distKm);

    const within60 = sites.filter((s) => s.distMi <= 60);
    return within60.length > 0 ? within60.slice(0, 5) : sites.slice(0, 2);
  }

  // OSRM Routing (Walking avoiding motorways, plus optional Driving)
  async function fetchRoute(from, to, profile, enabled) {
    const straightKm = haversineKm(from.lat, from.lon, to.lat, to.lon);
    const straightMi = kmToMiles(straightKm);

    if (!enabled) {
      return buildFallbackRoute(from, to, profile, straightMi, "OSM Routing disabled in Settings");
    }

    const base = profile === "driving"
      ? "https://routing.openstreetmap.de/routed-car/route/v1/driving"
      : "https://routing.openstreetmap.de/routed-foot/route/v1/foot";

    const url = `${base}/${from.lon.toFixed(5)},${from.lat.toFixed(5)};${to.lon.toFixed(5)},${to.lat.toFixed(5)}?overview=full&geometries=geojson&steps=true`;

    try {
      const res = await fetchWithTimeout(url, {}, 12000);
      if (!res.ok) throw new Error("Routing server returned error");
      const json = await res.json();
      if (!json.routes || !json.routes.length) throw new Error("No route found");

      const rt = json.routes[0];
      const distMi = kmToMiles(rt.distance / 1000);
      const distKm = rt.distance / 1000;
      const coords = (rt.geometry && rt.geometry.coordinates) || [];

      const rawSteps = (rt.legs && rt.legs[0] && rt.legs[0].steps) || [];
      const milestones = [];
      let accumMi = 0;
      let accumKm = 0;
      for (const st of rawSteps) {
        const stKm = (st.distance || 0) / 1000;
        const stMi = kmToMiles(stKm);
        accumMi += stMi;
        accumKm += stKm;
        const name = (st.name || "").trim();
        const type = st.maneuver && st.maneuver.type ? st.maneuver.type : "";
        const mod = st.maneuver && st.maneuver.modifier ? st.maneuver.modifier : "";
        if (type === "depart" || type === "arrive" || (name && stMi >= (distMi > 15 ? 0.6 : 0.2))) {
          const action = type === "depart"
            ? "Start"
            : type === "arrive"
              ? "Arrive at destination"
              : `${mod ? mod.charAt(0).toUpperCase() + mod.slice(1) + " onto " : "Follow "}${name}`;
          milestones.push({
            atMile: accumMi.toFixed(1),
            atKm: accumKm.toFixed(1),
            instruction: action,
            legMi: stMi.toFixed(1),
            legKm: stKm.toFixed(1)
          });
        }
      }

      let adultWalkTime = "", familyWalkTime = "", stopovers = [];
      if (profile === "walking") {
        const adultHours = distMi / 3.0;
        const familyHours = distMi / 2.0;
        adultWalkTime = adultHours <= 6 ? `${adultHours.toFixed(1)} hrs` : `~${Math.max(1, Math.ceil(distMi / 15))} day(s) (${adultHours.toFixed(0)} walking hrs)`;
        familyWalkTime = familyHours <= 6 ? `${familyHours.toFixed(1)} hrs` : `~${Math.max(1, Math.ceil(distMi / 10))} day(s) (${familyHours.toFixed(0)} walking hrs)`;

        if (distMi > 12) {
          const dailyTarget = 14;
          const days = Math.ceil(distMi / dailyTarget);
          for (let day = 1; day <= days; day++) {
            const targetMi = Math.min(distMi, day * dailyTarget);
            const frac = targetMi / distMi;
            const idx = Math.min(coords.length - 1, Math.floor(frac * (coords.length - 1)));
            const pt = coords[idx] || [to.lon, to.lat];
            stopovers.push({
              day: `Day ${day}`,
              cumMiles: `${targetMi.toFixed(1)} mi`,
              cumKm: `${(targetMi * 1.60934).toFixed(1)} km`,
              note: day === days
                ? `Arrive at ${to.customName}`
                : `Aim for shelter/campsite near ${pt[1].toFixed(3)}°N, ${Math.abs(pt[0]).toFixed(3)}°${pt[0] < 0 ? "W" : "E"}`
            });
          }
        }
      }

      const driveHours = rt.duration / 3600;
      const driveTime = driveHours < 1
        ? `${Math.round(rt.duration / 60)} mins`
        : `${Math.floor(driveHours)} hr ${Math.round((driveHours % 1) * 60)} min`;

      return {
        mode: profile,
        isFallback: false,
        distMi: distMi.toFixed(1),
        distKm: distKm.toFixed(1),
        driveTime,
        adultWalkTime,
        familyWalkTime,
        stopovers,
        milestones: milestones.slice(0, 14),
        coords
      };
    } catch (_) {
      return buildFallbackRoute(from, to, profile, straightMi, "Routing server unreachable (straight-line bearing)");
    }
  }

  function buildFallbackRoute(from, to, profile, straightMi, reason) {
    const estMi = straightMi * 1.25;
    const brg = degToCompass(bearingDeg(from.lat, from.lon, to.lat, to.lon));
    return {
      mode: profile,
      isFallback: true,
      fallbackReason: reason,
      distMi: estMi.toFixed(1),
      distKm: (estMi / 0.621371).toFixed(1),
      driveTime: `~${Math.max(10, Math.round((estMi / 35) * 60))} mins (est.)`,
      adultWalkTime: estMi <= 12 ? `~${(estMi / 3).toFixed(1)} hrs (est.)` : `~${Math.ceil(estMi / 15)} day(s) (est.)`,
      familyWalkTime: estMi <= 10 ? `~${(estMi / 2).toFixed(1)} hrs (est.)` : `~${Math.ceil(estMi / 10)} day(s) (est.)`,
      stopovers: [],
      milestones: [
        { atMile: "0.0", atKm: "0.0", instruction: `Head generally ${brg} toward ${to.customName} (${to.label})`, legMi: estMi.toFixed(1), legKm: (estMi / 0.621371).toFixed(1) }
      ],
      coords: [[from.lon, from.lat], [to.lon, to.lat]]
    };
  }

  // Look up GB Electricity DNO MPAN code (10-23) via official NESO Carbon Intensity API
  async function fetchDnoByPostcode(postcode, enabled) {
    if (!enabled || !postcode) return null;
    const cleaned = String(postcode).trim().toUpperCase().replace(/\s+/g, "");
    if (cleaned.length < 5) return null;
    const outcode = cleaned.slice(0, -3);
    if (outcode.startsWith("BT")) {
      return {
        isNorthernIreland: true,
        code: null,
        operator: "NIE Networks",
        regionName: "Northern Ireland",
        outcode
      };
    }

    const res = await fetchWithTimeout(
      `https://api.carbonintensity.org.uk/regional/postcode/${encodeURIComponent(outcode)}`,
      { headers: { Accept: "application/json" } },
      9000
    );
    if (!res.ok) {
      throw new Error(`NESO DNO lookup failed (HTTP ${res.status})`);
    }
    const json = await res.json();
    const entry = json && Array.isArray(json.data) && json.data[0];
    const regionId = entry && Number(entry.regionid);
    const map = window.HEB.DATA && window.HEB.DATA.NESO_REGION_TO_DNO;
    const mapped = map && map[regionId];
    if (!mapped) {
      throw new Error("Could not map postcode to a GB DNO licence area");
    }

    return {
      isNorthernIreland: false,
      code: mapped.code,
      operator: mapped.operator,
      regionName: mapped.regionName,
      nesoDnoRegion: entry.dnoregion || mapped.operator,
      outcode
    };
  }

  window.HEB.SERVICES = {
    haversineKm,
    kmToMiles,
    bearingDeg,
    degToCompass,
    resolveUkLocation,
    fetchDnoByPostcode,
    fetchOverpassLocalData,
    fetchPoliceNeighbourhood,
    fetchWeatherAndHistory,
    fetchEaFloodData,
    computeNearbyNuclearSites,
    fetchRoute
  };
})();
