/* ==========================================================================
   A4 PDF Book Export Engine (jsPDF — 100% Client-Side, Offline-Capable)
   Editorial Print Design: Butterick Practical Typography + Swiss Grid
   Zero Pastel Box Spam · Greyscale Home-Printer Friendly · Two-Pass Pagination
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  const PAGE_W = 210;
  const PAGE_H = 297;
  // Traditional book proportions: generous binding gutter & bottom margin
  const ML = 22;
  const MR = 18;
  const MT = 22;
  const MB = 24;
  const CW = PAGE_W - ML - MR; // 170 mm measure
  const COL_GUTTER = 8;
  const COL_W = (CW - COL_GUTTER) / 2; // 81 mm two-column measure

  // Print-safe monochrome-friendly palette (95% black/grey ink + restrained crimson)
  const C = {
    ink: [17, 20, 24],
    body: [42, 47, 54],
    muted: [96, 104, 114],
    rule: [198, 204, 212],
    ruleDark: [32, 36, 42],
    crimson: [185, 28, 28],
    white: [255, 255, 255]
  };

  function formatCreationDate(dateObj) {
    const d = dateObj || new Date();
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  function sanitizeText(str) {
    return String(str || "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2013|\u2014/g, "-")
      .replace(/\u2192/g, "->")
      .replace(/\u2022/g, "*")
      .replace(/£/g, "GBP ")
      .replace(/°/g, " deg ")
      .replace(/ŵ/g, "w")
      .replace(/−/g, "-")
      .replace(/[^\x20-\x7E\n]/g, "");
  }

  async function buildPdfDocument(guideData, config, preparedCoverImg) {
    const { jsPDF } = window.jspdf;
    const creationDateStr = formatCreationDate(new Date(guideData.generatedAt || Date.now()));
    const countCoverAsPage1 = !!(config.cover.enabled && config.pdf.includePageNumbers && config.pdf.includeCoverPageNumber);

    function runPass(tocMap) {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      const sectionPages = {};
      const pageMeta = [];
      let y = MT;
      let curHeader = { title: "" };

      function registerPage(isCover, headerTitle) {
        pageMeta.push({ isCover: !!isCover, headerTitle: headerTitle || "" });
      }

      function drawRunningHeader(title) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(...C.muted);
        doc.text(sanitizeText(title || ""), ML, 13.5);
        doc.text(sanitizeText(guideData.home.postcode || guideData.home.town || "UK"), PAGE_W - MR, 13.5, { align: "right" });
        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(ML, 15.5, PAGE_W - MR, 15.5);
      }

      function newPage(headerTitle) {
        doc.addPage();
        curHeader = { title: headerTitle || curHeader.title };
        registerPage(false, curHeader.title);
        drawRunningHeader(curHeader.title);
        y = MT + 3;
      }

      function ensureSpace(neededMm) {
        if (y + neededMm > PAGE_H - MB) {
          newPage(curHeader.title);
        }
      }

      // Smart section start: flows on same page when ample space remains (prevents orphan half-blank pages!)
      function startSection(headerTitle, minSpaceMm) {
        const remaining = PAGE_H - MB - y;
        if (y <= MT + 8) {
          curHeader = { title: headerTitle };
          return;
        }
        if (remaining < (minSpaceMm || 95)) {
          newPage(headerTitle);
        } else {
          curHeader = { title: headerTitle };
          y += 10;
        }
      }

      // Calm editorial chapter opener (serif title + quiet hairline, zero heavy red blocks)
      function drawChapterOpener(secId, title, subtitle) {
        curHeader = { title };
        sectionPages[secId] = doc.getNumberOfPages();

        doc.setDrawColor(...C.crimson);
        doc.setLineWidth(0.9);
        doc.line(ML, y, ML + 18, y);
        y += 6.5;

        doc.setFont("times", "bold");
        doc.setFontSize(18);
        doc.setTextColor(...C.ink);
        const titleLines = doc.splitTextToSize(sanitizeText(title), CW);
        doc.text(titleLines, ML, y);
        y += titleLines.length * 7.2 + 1;

        if (subtitle) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(...C.muted);
          const subLines = doc.splitTextToSize(sanitizeText(subtitle), CW - 8);
          doc.text(subLines, ML, y);
          y += subLines.length * 4.2 + 2.5;
        }

        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(ML, y, PAGE_W - MR, y);
        y += 6;
      }

      // Keep subheadings glued to following content (never orphan at page bottom)
      function drawSubheading(text) {
        ensureSpace(26);
        y += 2.5;
        doc.setFont("times", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(...C.ink);
        doc.text(sanitizeText(text), ML, y);
        y += 1.8;
        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(ML, y, PAGE_W - MR, y);
        y += 4.5;
      }

      function drawProse(text, isItalic) {
        doc.setFont("helvetica", isItalic ? "italic" : "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...(isItalic ? C.muted : C.body));
        const lines = doc.splitTextToSize(sanitizeText(text), CW - 6);
        const h = lines.length * 4.6;
        ensureSpace(h + 3);
        doc.text(lines, ML, y);
        y += h + 3;
      }

      // Editorial Note: pure white paper, crisp black left rule and black title text
      function drawEditorialNote(title, bullets) {
        const innerW = CW - 8;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.2);
        let h = 6;
        const wrapped = bullets.map((b) => {
          const lines = doc.splitTextToSize(sanitizeText(b), innerW);
          h += lines.length * 4.4 + 1.4;
          return lines;
        });

        ensureSpace(h + 4);
        doc.setDrawColor(...C.ink);
        doc.setLineWidth(0.7);
        doc.line(ML, y - 1, ML, y + h - 2);

        let cy = y + 2.5;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8);
        doc.setTextColor(...C.ink);
        doc.text(sanitizeText(title), ML + 5, cy);
        cy += 5;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.2);
        doc.setTextColor(...C.body);
        wrapped.forEach((lines) => {
          doc.text(lines, ML + 5, cy);
          cy += lines.length * 4.4 + 1.4;
        });

        y += h + 4;
      }

      // Two-Column Editorial Spread (tight, scannable rhythm to prevent stranding single items)
      function drawTwoColumnItems(items, isChecklist) {
        for (let i = 0; i < items.length; i += 2) {
          const pair = [items[i], items[i + 1]].filter(Boolean);

          const measured = pair.map((item) => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.4);
            const hLines = doc.splitTextToSize(sanitizeText(item.title), COL_W - 3);
            let totalH = hLines.length * 4.2 + 2.5;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.4);
            const list = item.steps || item.bullets || item.items || [];
            const bLines = list.map((b) => {
              const prefix = isChecklist ? "" : "- ";
              const lines = doc.splitTextToSize(prefix + sanitizeText(b), COL_W - (isChecklist ? 9 : 4));
              totalH += lines.length * 3.8 + 1.2;
              return lines;
            });
            return { item, hLines, bLines, totalH: totalH + 3 };
          });

          const rowH = Math.max(...measured.map((m) => m.totalH));
          if (y + rowH > PAGE_H - MB) {
            newPage(curHeader.title);
          }

          measured.forEach((m, colIdx) => {
            const x = ML + colIdx * (COL_W + COL_GUTTER);
            let cy = y;

            doc.setDrawColor(...C.ink);
            doc.setLineWidth(0.5);
            doc.line(x, cy, x + COL_W, cy);
            cy += 4.5;

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.4);
            doc.setTextColor(...C.ink);
            doc.text(m.hLines, x, cy);
            cy += m.hLines.length * 4.2 + 1.2;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.4);
            doc.setTextColor(...C.body);
            m.bLines.forEach((lines) => {
              if (isChecklist) {
                doc.setDrawColor(...C.ruleDark);
                doc.setLineWidth(0.3);
                doc.rect(x, cy - 2.4, 2.8, 2.8, "S");
                doc.text(lines, x + 5, cy);
              } else {
                doc.text(lines, x, cy);
              }
              cy += lines.length * 3.8 + 1.2;
            });
          });

          y += rowH + 3.5;
        }
      }

      // Open-ended Horizontal-Rule Table (zero vertical cages, crisp book typography)
      function drawTable(headers, rows, colWidths) {
        const widths = colWidths || headers.map(() => CW / headers.length);
        const pad = 2;

        function drawHeaderRow() {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2);
          doc.setTextColor(...C.muted);
          let cx = ML;
          headers.forEach((h, i) => {
            doc.text(sanitizeText(h), cx + (i === 0 ? 0 : pad), y + 3.5);
            cx += widths[i];
          });
          doc.setDrawColor(...C.ruleDark);
          doc.setLineWidth(0.45);
          doc.line(ML, y + 5.5, ML + CW, y + 5.5);
          y += 7;
        }

        ensureSpace(16);
        drawHeaderRow();

        doc.setFontSize(8.6);
        rows.forEach((row) => {
          const cellLines = row.map((cell, i) => doc.splitTextToSize(sanitizeText(cell), widths[i] - pad * 2));
          const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
          const rowH = maxLines * 4.0 + 3.2;

          if (y + rowH > PAGE_H - MB) {
            newPage(curHeader.title);
            drawHeaderRow();
          }

          let cx = ML;
          cellLines.forEach((lines, i) => {
            doc.setFont("helvetica", i === 0 ? "bold" : "normal");
            doc.setTextColor(...(i === 0 ? C.ink : C.body));
            doc.text(lines, cx + (i === 0 ? 0 : pad), y + 3.6);
            cx += widths[i];
          });

          doc.setDrawColor(...C.rule);
          doc.setLineWidth(0.2);
          doc.line(ML, y + rowH, ML + CW, y + rowH);
          y += rowH;
        });
        y += 5;
      }

      function drawImageFrame(dataUrl, format, caption, heightMm, xPos, widthMm) {
        if (!dataUrl) return;
        const x = xPos !== undefined ? xPos : ML;
        const w = widthMm !== undefined ? widthMm : CW;
        const h = heightMm || 86;
        if (xPos === undefined) ensureSpace(h + 11);
        try {
          doc.addImage(dataUrl, format || "PNG", x, y, w, h);
          doc.setDrawColor(...C.ruleDark);
          doc.setLineWidth(0.3);
          doc.rect(x, y, w, h, "S");
          if (xPos === undefined) {
            y += h + 3.5;
            if (caption) {
              doc.setFont("helvetica", "italic");
              doc.setFontSize(8);
              doc.setTextColor(...C.muted);
              doc.text(sanitizeText(caption), x, y);
              y += 5;
            }
          }
        } catch (_) {}
      }

      // ================================================================
      // 1. COVER PAGE (Optional — Optional Page Number!)
      // ================================================================
      if (config.cover.enabled) {
        registerPage(true, "");

        // Full-page graphic behind cover text (already opacity-baked JPEG on white)
        if (config.cover.graphicMode === "fullpage" && preparedCoverImg) {
          try {
            doc.addImage(preparedCoverImg, "JPEG", 0, 0, PAGE_W, PAGE_H);
          } catch (_) {}
        }

        // Refined Swiss binding bar
        doc.setFillColor(...C.ink);
        doc.rect(0, 0, 4.5, PAGE_H, "F");

        // Logo Mode positioning
        const logoSize = config.cover.logoSizeMm || 34;
        const pos = config.cover.logoPosition || "top-right";
        if (config.cover.graphicMode === "logo" && preparedCoverImg) {
          let lx = ML, ly = 18;
          if (pos === "top-left") { lx = ML; ly = 18; }
          else if (pos === "top-center") { lx = (PAGE_W - logoSize) / 2; ly = 18; }
          else if (pos === "top-right") { lx = PAGE_W - MR - logoSize; ly = 18; }
          else if (pos === "center") { lx = (PAGE_W - logoSize * 1.35) / 2; ly = 132; }
          else if (pos === "bottom-left") { lx = ML; ly = PAGE_H - 60 - logoSize; }
          else if (pos === "bottom-right") { lx = PAGE_W - MR - logoSize; ly = PAGE_H - 60 - logoSize; }
          const drawSz = pos === "center" ? logoSize * 1.35 : logoSize;
          try {
            doc.addImage(preparedCoverImg, "JPEG", lx, ly, drawSz, drawSz);
          } catch (_) {}
        }

        // FIX: top-left, top-center, AND top-right ALL push the cover title down below the logo!
        const isTopLogo = config.cover.graphicMode === "logo" && (pos === "top-left" || pos === "top-center" || pos === "top-right");
        let cy = isTopLogo ? Math.max(58, 18 + logoSize + 14) : 34;

        doc.setDrawColor(...C.crimson);
        doc.setLineWidth(1.0);
        doc.line(ML, cy, ML + 26, cy);
        cy += 11;

        // Authoritative Serif Cover Title
        doc.setFont("times", "bold");
        doc.setFontSize(30);
        doc.setTextColor(...C.ink);
        const titleLines = doc.splitTextToSize(sanitizeText(config.cover.title || "Household Emergency Book"), CW - 6);
        doc.text(titleLines, ML, cy);
        cy += titleLines.length * 11.5 + 4;

        if (config.cover.subtitle) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(11);
          doc.setTextColor(...C.body);
          const subLines = doc.splitTextToSize(sanitizeText(config.cover.subtitle), CW - 12);
          doc.text(subLines, ML, cy);
          cy += subLines.length * 5.4 + 9;
        }

        // Clean Location Block (hairline rules, clean white backing)
        doc.setFillColor(255, 255, 255);
        doc.rect(ML, cy, CW, 27, "F");
        doc.setDrawColor(...C.ink);
        doc.setLineWidth(0.6);
        doc.line(ML, cy, ML + CW, cy);
        doc.setLineWidth(0.25);
        doc.line(ML, cy + 27, ML + CW, cy + 27);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.2);
        doc.setTextColor(...C.muted);
        doc.text(guideData.home.isTownCentre ? "Prepared for (town or city centre)" : "Prepared for", ML, cy + 6.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.setTextColor(...C.ink);
        doc.text(sanitizeText(guideData.home.label), ML, cy + 14.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...C.body);
        doc.text(
          sanitizeText(`Coordinates: ${guideData.home.lat.toFixed(5)} N, ${Math.abs(guideData.home.lon).toFixed(5)} ${guideData.home.lon < 0 ? "W" : "E"}  |  Council: ${guideData.home.council || "UK"}  |  ${guideData.home.country || "UK"}`),
          ML,
          cy + 22
        );
        cy += 38;

        // Quick-Jump Index Columns (only show enabled sections, auto-resizing remaining cards across full width)
        const qjCards = [
          { q: "Something just happened?", sec: "first10" },
          { q: "Need local help or numbers?", sec: "localDirectory" },
          { q: "Getting to loved ones?", sec: "routes" }
        ].filter((c) => !!config.sections[c.sec]);

        if (qjCards.length > 0) {
          const gap = 5;
          const cardW = (CW - gap * (qjCards.length - 1)) / qjCards.length;
          qjCards.forEach((card, i) => {
            const cx = ML + i * (cardW + gap);
            doc.setFillColor(255, 255, 255);
            doc.rect(cx, cy, cardW, 24, "F");
            doc.setDrawColor(...C.crimson);
            doc.setLineWidth(0.8);
            doc.line(cx, cy, cx + cardW, cy);
            doc.setDrawColor(...C.rule);
            doc.setLineWidth(0.25);
            doc.line(cx, cy + 24, cx + cardW, cy + 24);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.2);
            doc.setTextColor(...C.ink);
            const qLines = doc.splitTextToSize(card.q, cardW - 2);
            doc.text(qLines, cx, cy + 7.5);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.8);
            doc.setTextColor(...C.ink);
            const pg = tocMap && tocMap[card.sec];
            doc.text(pg ? `Turn to page ${pg}` : "See contents", cx, cy + 20);
          });
        }

        // Bottom Colophon
        const fy = PAGE_H - 34;
        doc.setFillColor(255, 255, 255);
        doc.rect(ML, fy, CW, 22, "F");
        doc.setDrawColor(...C.ink);
        doc.setLineWidth(0.45);
        doc.line(ML, fy, ML + CW, fy);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.8);
        doc.setTextColor(...C.ink);
        doc.text("Emergency: 999 or 112   |   NHS urgent advice: 111   |   Power cut: 105", ML, fy + 6.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.2);
        doc.setTextColor(...C.muted);
        doc.text("Keep this copy where everyone in your household can find it. Review and reprint annually.", ML, fy + 12.2);

        if (config.pdf.includeCreationDate) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2);
          doc.setTextColor(...C.body);
          doc.text(sanitizeText(`Created ${creationDateStr}`), ML, fy + 18);
        }

        // Start Contents on next page
        doc.addPage();
        registerPage(false, "Contents");
        drawRunningHeader("Contents");
        y = MT + 3;
      } else {
        registerPage(false, "Contents");
        drawRunningHeader("Contents");
        y = MT + 3;
      }

      // ================================================================
      // 2. TABLE OF CONTENTS
      // ================================================================
      doc.setFont("times", "bold");
      doc.setFontSize(20);
      doc.setTextColor(...C.ink);
      doc.text("Contents", ML, y);
      y += 6;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.setTextColor(...C.muted);
      doc.text(sanitizeText(`${config.cover.title || "Household Emergency Book"}  |  ${guideData.home.label}`), ML, y);
      y += 6;
      doc.setDrawColor(...C.ruleDark);
      doc.setLineWidth(0.45);
      doc.line(ML, y, PAGE_W - MR, y);
      y += 7;

      const enabledSections = window.HEB.DATA.SECTIONS.filter((s) => config.sections[s.id]);
      enabledSections.forEach((sec, idx) => {
        ensureSpace(9);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(...C.ink);
        doc.text(String(idx + 1).padStart(2, "0"), ML, y);

        doc.setFont("helvetica", "bold");
        doc.setTextColor(...C.ink);
        doc.text(sanitizeText(sec.title), ML + 10, y);

        const pg = tocMap && tocMap[sec.id];
        if (pg && config.pdf.includePageNumbers) {
          doc.setFont("helvetica", "normal");
          doc.setTextColor(...C.body);
          doc.text(String(pg), PAGE_W - MR, y, { align: "right" });
        }

        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.2);
        doc.line(ML, y + 2.4, PAGE_W - MR, y + 2.4);
        y += 7.8;
      });

      y += 6;
      drawEditorialNote(
        "How to use this handbook",
        [
          guideData.home.isTownCentre
            ? `Distances and routes are measured from the centre of ${guideData.home.town}.`
            : `All local distances, maps, and routes are calculated from UK postcode ${guideData.home.postcode}.`,
          "Always follow live instructions from emergency services (999 or 112), the Met Office, and your local Resilience Forum.",
          `Emergency radio broadcasts: ${guideData.regional ? guideData.regional.bbcLocal + " and " + guideData.regional.bbcNational : window.HEB.DATA.BBC_NATIONAL_EMERGENCY_RADIO}.`
        ],
        false
      );

      // ================================================================
      // SECTIONS 01–13 (Flow cleanly without forced empty half-pages!)
      // ================================================================
      if (config.sections.first10) {
        newPage("The first 10 minutes");
        drawChapterOpener("first10", "The first 10 minutes", "Immediate life-safety actions when an emergency begins.");
        drawTwoColumnItems(window.HEB.DATA.FIRST_10_MINUTES, false);
      }

      if (config.sections.firstAid) {
        const fam = window.HEB.DATA.FIRST_AID_METADATA;
        startSection("First aid", 95);
        drawChapterOpener(
          "firstAid",
          `First aid (Retrieved ${fam.retrievedDate})`,
          `Source: ${fam.source}. Call 999 or 112 immediately for life-threatening emergencies.`
        );
        drawTwoColumnItems(window.HEB.DATA.FIRST_AID_GUIDES, false);
      }

      if (config.sections.localDirectory) {
        startSection("Local area and emergency directory", 125);
        drawChapterOpener("localDirectory", "Local area, maps, and emergency directory", `Hyper-local services, statutory numbers, utility codes, and FM radio frequencies for ${guideData.home.label}.`);

        if (guideData.maps && guideData.maps.local) {
          drawImageFrame(guideData.maps.local, "PNG", "Local street map: Red = Home, Blue H = Hospital, Green Rx = Pharmacy, Cyan W = Water source.", 86);
        }

        drawSubheading("National and regional UK emergency numbers");
        const natRows = window.HEB.DATA.UK_NATIONAL_NUMBERS.map((n) => [n.service, n.number, n.note]);
        if (guideData.regional) {
          natRows.push(["Electricity network", guideData.regional.dno, guideData.regional.dnoReporting]);
          natRows.push(["Water company", guideData.regional.water, "Mains water supply and leaks"]);
          natRows.push([guideData.regional.floodAuthority, guideData.regional.floodPhone, "24/7 flood warnings and advice"]);
          natRows.push(["BBC Local Radio", guideData.regional.bbcLocal, "County flood, road, and utility updates"]);
          natRows.push(["National Emergency Radio", guideData.regional.bbcNational, "Power-resilient national broadcasts"]);
        }
        drawTable(["Service", "Number / frequency", "Notes"], natRows, [44, 52, 74]);

        drawSubheading("Key household utility codes (where to find them)");
        drawTable(
          ["Utility", "Code / reference", "Purpose & where to find it"],
          window.HEB.DATA.UK_UTILITY_CODES.map((u) => [u.utility, u.code, `${u.purpose} Find it: ${u.whereToFind}`]),
          [18, 52, 100]
        );

        if (guideData.police) {
          drawSubheading("Local neighbourhood policing team");
          drawTable(
            ["Police force", "Neighbourhood team", "Contact"],
            [[guideData.police.forceName, guideData.police.teamName, guideData.police.telephone || "101 / 999"]],
            [50, 58, 62]
          );
        }

        const osm = guideData.overpass;
        if (osm) {
          const serviceRows = [];
          (osm.hospitals || []).forEach((h) => serviceRows.push(["Hospital" + (h.emergency ? " (A&E)" : ""), h.name, `${h.distMi.toFixed(1)} mi ${h.compass}`, h.phone || h.address || "-"]));
          (osm.gps || []).slice(0, 4).forEach((g) => serviceRows.push(["GP / Clinic", g.name, `${g.distMi.toFixed(1)} mi ${g.compass}`, g.phone || g.address || "-"]));
          (osm.pharmacies || []).slice(0, 4).forEach((p) => serviceRows.push(["Pharmacy", p.name, `${p.distMi.toFixed(1)} mi ${p.compass}`, p.openingHours || p.phone || p.address || "-"]));
          (osm.policeStations || []).slice(0, 2).forEach((p) => serviceRows.push(["Police station", p.name, `${p.distMi.toFixed(1)} mi ${p.compass}`, p.address || "101 / 999"]));
          (osm.fireStations || []).slice(0, 2).forEach((f) => serviceRows.push(["Fire station", f.name, `${f.distMi.toFixed(1)} mi ${f.compass}`, f.address || "999"]));

          if (serviceRows.length) {
            drawSubheading("Nearest mapped services (OpenStreetMap)");
            drawTable(["Type", "Name", "Distance", "Details"], serviceRows, [30, 56, 25, 59]);
          }
        }
      }

      if (config.sections.hazards) {
        startSection("Hazards, flood risk, and shelter", 125);
        drawChapterOpener("hazards", "Hazards, flood risk, and shelter zones", "Concentric 2, 5, and 10 mile range rings, ONR nuclear and industrial sites, prevailing wind, and flood gauges.");

        if (guideData.maps && guideData.maps.hazards) {
          drawImageFrame(guideData.maps.hazards, "PNG", "Wider area hazard map with 2, 5, and 10 mile range rings around home.", 88);
        }

        if (guideData.weather) {
          drawEditorialNote(
            `Prevailing wind: from ${guideData.weather.prevailingWindFrom} toward ${guideData.weather.prevailingWindToward}`,
            [
              `Over the past 10 years, wind at this location most frequently blows from the ${guideData.weather.prevailingWindFrom} (${guideData.weather.prevailingWindDeg} deg) toward the ${guideData.weather.prevailingWindToward}.`,
              "In a chemical fire or smoke plume: GO IN, STAY IN, TUNE IN. If instructed to evacuate, move crosswind (perpendicular to the wind), never directly downwind."
            ],
            false
          );
        }

        if (guideData.nuclearSites && guideData.nuclearSites.length) {
          drawSubheading("Nearest ONR licensed UK nuclear sites");
          drawTable(
            ["Site", "Type", "Distance", "Wind assessment"],
            guideData.nuclearSites.map((n) => [n.name, n.type, `${n.distMi.toFixed(1)} mi ${n.compass}`, n.downwindNote]),
            [42, 44, 28, 56]
          );
        }

        if (guideData.overpass && guideData.overpass.hazards && guideData.overpass.hazards.length) {
          drawSubheading("Nearby industrial, power, and storage facilities");
          drawTable(
            ["Facility", "Category", "Distance and bearing"],
            guideData.overpass.hazards.map((h) => [h.name, h.kind, `${h.distMi.toFixed(1)} mi ${h.compass}`]),
            [72, 62, 36]
          );
        }

        if (guideData.flood) {
          drawSubheading("Flood monitoring and water gauges");
          drawProse(guideData.flood.note, false);
          if (guideData.flood.activeAlerts && guideData.flood.activeAlerts.length) {
            drawEditorialNote(
              "Active Environment Agency flood alerts at generation time",
              guideData.flood.activeAlerts.map((a) => `${a.severity}: ${a.description}`),
              true
            );
          }
          if (guideData.flood.stations && guideData.flood.stations.length) {
            drawTable(
              ["Monitoring station", "River / waterbody", "Distance"],
              guideData.flood.stations.map((s) => [s.label, s.riverName || s.town || "-", s.distMi ? `${s.distMi} mi` : "-"]),
              [72, 66, 32]
            );
          }
        }
      }

      if (config.sections.procedures) {
        startSection("Specific UK emergency procedures", 95);
        drawChapterOpener("procedures", "Specific UK emergency procedures", "Structured action plans tailored for UK infrastructure and hazards.");
        drawTwoColumnItems(window.HEB.DATA.UK_PROCEDURES, false);
      }

      if (config.sections.waterFood) {
        startSection("Water, food, and sanitation", 110);
        drawChapterOpener("waterFood", "Water, food, and sanitation", "Nearby potential water sources, 2-step purification diagrams, and off-grid sanitation.");

        if (guideData.overpass && guideData.overpass.waterSources && guideData.overpass.waterSources.length) {
          drawSubheading("Nearest mapped potential water sources");
          drawTable(
            ["Location / name", "Type", "Distance and bearing"],
            guideData.overpass.waterSources.map((w) => [w.name, w.kind, `${w.distMi.toFixed(1)} mi ${w.compass}`]),
            [72, 60, 38]
          );
        }

        drawSubheading("Making water safe to drink (technical diagrams)");
        // Side-by-side Nano Banana DK/Haynes print-crisp technical diagrams!
        const filterImg = window.HEB.GRAPHICS.getDiagramDataUrl("water-filter");
        const tarpImg = window.HEB.GRAPHICS.getDiagramDataUrl("rain-tarp");
        if (filterImg || tarpImg) {
          const diagH = 54;
          ensureSpace(diagH + 14);
          if (filterImg) drawImageFrame(filterImg, "JPEG", "", diagH, ML, COL_W);
          if (tarpImg) drawImageFrame(tarpImg, "JPEG", "", diagH, ML + COL_W + COL_GUTTER, COL_W);
          y += diagH + 4;
          doc.setFont("helvetica", "italic");
          doc.setFontSize(7.8);
          doc.setTextColor(...C.muted);
          doc.text("Diagram A: Layered bottle filter (boil/disinfect after).", ML, y);
          doc.text("Diagram B: Rainwater collection tarpaulin setup.", ML + COL_W + COL_GUTTER, y);
          y += 6;
        }

        window.HEB.DATA.WATER_FOOD_GUIDE.purificationSteps.forEach((st) => {
          drawEditorialNote(st.step, [st.detail], false);
        });

        drawSubheading("Off-grid sanitation and hygiene");
        drawEditorialNote("Toilet and hygiene without mains water", window.HEB.DATA.WATER_FOOD_GUIDE.sanitationNotes, false);
      }

      if (config.sections.warmthRadio) {
        startSection("Warmth, light, and emergency radio", 95);
        drawChapterOpener("warmthRadio", "Warmth, light, and emergency radio", "Safe off-grid heating, carbon monoxide precautions, and emergency FM radio frequencies.");

        if (guideData.regional) {
          drawEditorialNote(
            "Your emergency FM radio frequencies",
            [
              `BBC Local Radio: ${guideData.regional.bbcLocal}`,
              `National Emergency Broadcast: ${guideData.regional.bbcNational}`,
              "Keep a battery-powered or wind-up FM/AM radio with fresh spare batteries."
            ],
            false
          );
        }

        window.HEB.DATA.WARMTH_RADIO_GUIDE.forEach((g, idx) => {
          drawEditorialNote(g.title, g.bullets, idx === 0);
        });
      }

      // Section 08: Official UK CMO National Power Outage Radio Scripts
      if (config.sections.cmoScripts) {
        const cmo = window.HEB.DATA.UK_CMO_SCRIPTS;
        startSection("UK Government power outage radio scripts", 100);
        drawChapterOpener("cmoScripts", "UK Government power outage radio scripts", "Official public health advice from the 4 UK Chief Medical Officers (GOV.UK, Open Government Licence v3.0).");
        drawProse(cmo.attribution, true);
        cmo.scripts.forEach((sc) => {
          drawSubheading(sc.title);
          drawProse(`"${sc.opening}"`, true);
          drawEditorialNote("Key guidance from this broadcast", sc.points, sc.title.toLowerCase().includes("cold"));
        });
      }

      if (config.sections.routes) {
        startSection("Routes to loved ones", 125);
        drawChapterOpener("routes", "Routes to loved ones", "Motorway-free walking routes (and optional driving routes) to your named destinations.");

        if (!guideData.routes || !guideData.routes.length) {
          drawProse("No loved-one destinations were added. Add named postcodes or towns in the Builder tab to include custom route maps here.", true);
        } else {
          guideData.routes.forEach((entry, idx) => {
            if (idx > 0) newPage(`Route to ${entry.dest.customName}`);
            drawSubheading(`${entry.dest.customName} (${entry.dest.label})`);

            if (entry.walking) {
              const w = entry.walking;
              drawTable(
                ["Walking distance", "Adult pace (~3 mph)", "Family pace (~2 mph)", "Route basis"],
                [[`${w.distMi} mi (${w.distKm} km)`, w.adultWalkTime, w.familyWalkTime, w.isFallback ? "Straight-line est." : "OSM Foot (no motorways)"]],
                [38, 42, 42, 48]
              );
              if (entry.walkingMap) {
                drawImageFrame(entry.walkingMap, "PNG", `Walking route from home to ${entry.dest.customName} (${w.distMi} miles).`, 74);
              }
              if (w.stopovers && w.stopovers.length) {
                drawSubheading("Multi-day walking stages");
                drawTable(
                  ["Stage", "Cumulative distance", "Suggested stopover area"],
                  w.stopovers.map((s) => [s.day, s.cumMiles, s.note]),
                  [24, 36, 110]
                );
              }
              if (w.milestones && w.milestones.length) {
                drawSubheading("Key walking waypoints");
                drawTable(
                  ["Mile", "Direction / road / path", "Leg"],
                  w.milestones.map((m) => [m.atMile, m.instruction, `${m.legMi} mi`]),
                  [18, 128, 24]
                );
              }
            }

            if (entry.driving) {
              const d = entry.driving;
              drawSubheading(`Driving route to ${entry.dest.customName}`);
              drawTable(
                ["Driving distance", "Typical drive time", "Route basis"],
                [[`${d.distMi} mi (${d.distKm} km)`, d.driveTime, d.isFallback ? "Straight-line est." : "OSM Road Network"]],
                [50, 52, 68]
              );
              if (entry.drivingMap) {
                drawImageFrame(entry.drivingMap, "PNG", `Driving route from home to ${entry.dest.customName} (${d.distMi} miles).`, 66);
              }
            }
          });
        }
      }

      if (config.sections.weather) {
        startSection("Local weather profile and 10-year extremes", 100);
        drawChapterOpener("weather", "Local weather profile and 10-year extremes", "Historical local weather extremes (Open-Meteo 10-year archive) and annual kit check schedule.");

        if (guideData.weather) {
          const w = guideData.weather;
          drawTable(
            ["Metric (10-year local archive)", "Recorded value", "Date / context"],
            [
              ["Highest daily temperature", `${w.maxTempC} C`, w.maxTempDate],
              ["Lowest daily temperature", `${w.minTempC} C`, w.minTempDate],
              ["Wettest single day", `${w.maxRainMm} mm`, w.maxRainDate],
              ["Strongest daily wind speed", `${w.maxWindMph} mph`, w.maxWindDate],
              ["Average annual rainfall", `${w.avgAnnualRainMm} mm / yr`, `${w.periodStart} to ${w.periodEnd}`],
              ["Average frost days / year", `${w.avgFrostDaysPerYear} days / yr`, `Days >= 30 C in 10 yrs: ${w.hotDays30CIn10Yrs}`]
            ],
            [62, 44, 64]
          );
        } else {
          drawProse("Open-Meteo weather archive was disabled or unavailable during generation.", true);
        }

        drawSubheading("Month-by-month preparedness and kit check calendar");
        drawTable(
          ["Month", "Recommended household check"],
          window.HEB.DATA.MONTHLY_CALENDAR.map((m) => [m.month, m.task]),
          [22, 148]
        );
      }

      if (config.sections.checklists) {
        startSection("Preparedness checklists", 100);
        drawChapterOpener("checklists", "Preparedness checklists", "Tick off items as you assemble your 72-hour household supplies (aligned with British Red Cross and UK Gov Prepare).");
        drawEditorialNote("Household planning tips (British Red Cross 72-hour guide)", window.HEB.DATA.RED_CROSS_PLAN_TIPS, false);
        drawTwoColumnItems(window.HEB.DATA.CHECKLISTS, true);
      }

      // Section 12: Data Source URLs (Immediately before Printable Extras!)
      if (config.sections.dataSourcesList) {
        startSection("Data sources and reference URLs", 90);
        drawChapterOpener("dataSourcesList", "Data sources and reference URLs", "Public UK APIs, statutory registries, and official publications used to assemble this handbook.");
        const srcRows = (guideData.activeSourceObjects || []).map((ds) => [ds.name, ds.kind, ds.url]);
        drawTable(["Source", "Type", "Reference URL"], srcRows, [50, 32, 88]);
      }

      // Section 13: Printable Extras (Fridge Sheet & Cut-Out Wallet Cards)
      if (config.sections.extras) {
        newPage("Fridge quick-reference sheet");
        drawChapterOpener("extras", "Fridge quick-reference sheet", "Pin this single page to your fridge or inside a kitchen cupboard for instant reference.");

        const nearestHosp = guideData.overpass && guideData.overpass.hospitals && guideData.overpass.hospitals[0];
        drawTable(
          ["Critical reference", "Details"],
          [
            ["Home location / postcode", guideData.home.label],
            ["Emergency services", "999 or 112 (press 55 on mobile if unable to speak)"],
            ["NHS urgent advice / Police non-emergency", "NHS: 111   |   Police: 101"],
            ["Power cut / Gas leak", `Power: 105   |   Gas: ${guideData.regional ? guideData.regional.gas : "0800 111 999"}`],
            ["Floodline", guideData.regional ? `${guideData.regional.floodAuthority}: ${guideData.regional.floodPhone}` : "0345 988 1188"],
            ["Nearest mapped hospital", nearestHosp ? `${nearestHosp.name} (${nearestHosp.distMi.toFixed(1)} mi ${nearestHosp.compass})` : "Check Local Directory"],
            ["BBC Local Radio (FM)", guideData.regional ? guideData.regional.bbcLocal : "Regional BBC Local Radio (92-105 FM)"],
            ["National Emergency Radio (FM)", guideData.regional ? guideData.regional.bbcNational : window.HEB.DATA.BBC_NATIONAL_EMERGENCY_RADIO]
          ],
          [60, 110]
        );

        drawSubheading("Household meeting plan, utility shut-offs, and account codes (write in by hand)");
        drawTable(
          ["Item", "Write in location, code, or contact"],
          [
            ["Water stopcock location", ""],
            ["Fuse box / consumer unit location", ""],
            ["Gas shut-off valve location", ""],
            ["Power: Electricity Supply Number (MPAN)", ""],
            ["Power: DNO code (first 2 digits of MPAN)", ""],
            ["Power: Rota block code (planned rolling outages)", ""],
            ["Gas: Meter Point Reference Number (MPRN)", ""],
            ["Near-home meeting point (2-5 min walk)", ""],
            ["Further-away meeting point (if evacuated)", ""],
            ["Out-of-area check-in contact (name and phone)", ""]
          ],
          [78, 92]
        );

        newPage("Cut-out wallet emergency cards");
        drawChapterOpener("walletCards", "Cut-out wallet emergency cards", "Cut along the dashed lines and keep one card in each family member's wallet, purse, or school bag.");

        const cardW = 81;
        const cardH = 52;
        for (let idx = 0; idx < 4; idx++) {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const cx = ML + col * (cardW + 8);
          const cy = y + row * (cardH + 10);

          doc.setDrawColor(...C.ink);
          doc.setLineDashPattern([2, 1.5], 0);
          doc.setLineWidth(0.3);
          doc.rect(cx, cy, cardW, cardH, "S");
          doc.setLineDashPattern([], 0);

          doc.setFillColor(...C.ink);
          doc.rect(cx, cy, cardW, 6.2, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.4);
          doc.setTextColor(...C.white);
          doc.text("EMERGENCY WALLET CARD  |  999 / 112", cx + 3, cy + 4.3);

          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.2);
          doc.setTextColor(...C.ink);
          doc.text(sanitizeText(`Home: ${guideData.home.postcode || guideData.home.town}`), cx + 3, cy + 12);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.8);
          doc.text("Name: ____________________________________", cx + 3, cy + 18);
          doc.text("ICE Contact 1: ___________________________", cx + 3, cy + 23.8);
          doc.text("ICE Contact 2: ___________________________", cx + 3, cy + 29.6);
          doc.text("Meeting Point: ___________________________", cx + 3, cy + 35.4);
          doc.text("Medical / Allergies: _____________________", cx + 3, cy + 41.2);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(6.4);
          doc.setTextColor(...C.muted);
          doc.text("NHS: 111 | Power: 105 | Radio 2: 88-91 FM | Radio 4: 92-95 FM", cx + 3, cy + 48);
        }
      }

      // ================================================================
      // FOOTERS (Interior pages + optional Cover Page Number!)
      // ================================================================
      const totalPages = doc.getNumberOfPages();
      const numberedTotal = countCoverAsPage1 ? totalPages : (config.cover.enabled ? totalPages - 1 : totalPages);

      for (let p = 1; p <= totalPages; p++) {
        const meta = pageMeta[p - 1];
        if (meta && meta.isCover) {
          // Optional page number on cover page
          if (countCoverAsPage1) {
            doc.setPage(p);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.2);
            doc.setTextColor(...C.body);
            doc.text(`Page 1 of ${numberedTotal}`, PAGE_W - MR, PAGE_H - 16, { align: "right" });
          }
          continue;
        }

        doc.setPage(p);
        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(ML, PAGE_H - 15, PAGE_W - MR, PAGE_H - 15);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(...C.muted);

        const leftFooter = config.pdf.includeCreationDate
          ? `${sanitizeText(config.cover.title || "Household Emergency Book")}  |  Created ${creationDateStr}`
          : sanitizeText(config.cover.title || "Household Emergency Book");
        doc.text(leftFooter, ML, PAGE_H - 10);

        if (config.pdf.includePageNumbers) {
          const displayNum = countCoverAsPage1 ? p : (config.cover.enabled ? p - 1 : p);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(...C.body);
          doc.text(`Page ${displayNum} of ${numberedTotal}`, PAGE_W - MR, PAGE_H - 10, { align: "right" });
        }
      }

      return { doc, sectionPages };
    }

    // Two-pass build for exact TOC & Cover Quick-Jump page numbers
    const pass1 = runPass(null);
    const adjustedToc = {};
    Object.keys(pass1.sectionPages).forEach((k) => {
      const rawPage = pass1.sectionPages[k];
      adjustedToc[k] = countCoverAsPage1 ? rawPage : (config.cover.enabled ? rawPage - 1 : rawPage);
    });
    const pass2 = runPass(adjustedToc);
    return pass2.doc;
  }

  async function exportPdfBook(guideData, config) {
    let preparedCoverImg = null;
    if (config.cover.enabled && config.cover.graphicMode !== "none") {
      const srcUrl = window.HEB.GRAPHICS.getGraphicDataUrl(
        config.cover.graphicMode,
        config.cover.graphicMode === "fullpage" ? config.cover.fullPageGraphicId : config.cover.logoGraphicId,
        config.cover.customImageDataUrl
      );
      if (srcUrl) {
        if (config.cover.graphicMode === "fullpage") {
          const safeOpacity = Math.max(0.05, Math.min(0.45, (config.cover.fullPageOpacity || 18) / 100));
          preparedCoverImg = await window.HEB.GRAPHICS.rasterizeImageToPng(srcUrl, 1050, 1485, safeOpacity);
        } else {
          preparedCoverImg = await window.HEB.GRAPHICS.rasterizeImageToPng(srcUrl, 480, 480, 1);
        }
      }
    }

    const doc = await buildPdfDocument(guideData, config, preparedCoverImg);
    const slug = (guideData.home.postcode || guideData.home.town || "uk")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const dateSlug = new Date().toISOString().slice(0, 10);
    doc.save(`emergency-book-${slug}-${dateSlug}.pdf`);
  }

  window.HEB.PDF = {
    exportPdfBook
  };
})();
