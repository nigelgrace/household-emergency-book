/* ==========================================================================
   A4 / A5 PDF Book Export Engine (jsPDF — 100% Client-Side, Offline-Capable)
   Editorial Print Design: Butterick Practical Typography + Swiss Grid
   Supports A4 & A5 Portrait, Duplex Margins, Ink-Saver Monochrome, Notes Pages
   ========================================================================== */

(function () {
  window.HEB = window.HEB || {};

  function formatCreationDate(dateObj) {
    const d = dateObj || new Date();
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  function formatReviewDate(dateObj) {
    const d = new Date((dateObj || new Date()).getTime());
    d.setFullYear(d.getFullYear() + 1);
    return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  }

  // B2: Normalize accented Latin characters (Welsh/Gaelic place names) before ASCII filtering
  function sanitizeText(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2013|\u2014/g, "-")
      .replace(/\u2192/g, "->")
      .replace(/\u2022/g, "*")
      .replace(/£/g, "GBP ")
      .replace(/°/g, " deg ")
      .replace(/−/g, "-")
      .replace(/[^\x20-\x7E\n]/g, "");
  }

  function getOrderedEnabledSections(config) {
    const map = new Map(window.HEB.DATA.SECTIONS.map((s) => [s.id, s]));
    const order = Array.isArray(config.sectionOrder) && config.sectionOrder.length
      ? config.sectionOrder
      : window.HEB.DATA.SECTIONS.map((s) => s.id);
    const out = [];
    for (const id of order) {
      if (map.has(id) && config.sections[id]) out.push(map.get(id));
    }
    for (const s of window.HEB.DATA.SECTIONS) {
      if (config.sections[s.id] && !out.includes(s)) out.push(s);
    }
    return out;
  }

  async function buildPdfDocument(guideData, config, media) {
    const { jsPDF } = window.jspdf;
    const pdfCfg = config.pdf || {};
    const isA5 = pdfCfg.pageSize === "a5";
    const isKm = pdfCfg.distanceUnit === "km";
    const isDuplex = !!pdfCfg.duplexMargins;
    const isMono = !!pdfCfg.monochrome;
    const appVersion = window.HEB.VERSION || "1.1.4";

    function fmtDist(distMi, distKm) {
      if (isKm) {
        const val = Number.isFinite(Number(distKm)) && distKm !== "" ? Number(distKm) : Number(distMi) * 1.60934;
        return Number.isFinite(val) ? `${val.toFixed(1)} km` : "-";
      }
      const val = Number.isFinite(Number(distMi)) && distMi !== "" ? Number(distMi) : Number(distKm) * 0.621371;
      return Number.isFinite(val) ? `${val.toFixed(1)} mi` : "-";
    }

    function fmtDistLong(distMi, distKm) {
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
      return isKm ? `${Math.round(n * 1.60934)} km/h` : `${n} mph`;
    }

    const PAGE_W = isA5 ? 148 : 210;
    const PAGE_H = isA5 ? 210 : 297;
    const INNER_M = isA5 ? 15 : 22;
    const OUTER_M = isA5 ? 11 : 18;
    const MT = isA5 ? 16 : 22;
    const MB = isA5 ? 18 : 24;
    const CW = PAGE_W - INNER_M - OUTER_M; // 170 mm (A4) or 122 mm (A5)
    const COL_GUTTER = isA5 ? 5 : 8;
    const COL_W = (CW - COL_GUTTER) / 2;

    const SF = isA5 ? 0.85 : 1.0; // font scale
    const SS = isA5 ? 0.80 : 1.0; // vertical spacing scale

    const C = {
      ink: [17, 20, 24],
      body: [42, 47, 54],
      muted: [96, 104, 114],
      rule: [198, 204, 212],
      ruleDark: [32, 36, 42],
      crimson: isMono ? [17, 20, 24] : [185, 28, 28],
      white: [255, 255, 255]
    };

    const createdObj = new Date(guideData.generatedAt || Date.now());
    const creationDateStr = formatCreationDate(createdObj);
    const reviewDateStr = formatReviewDate(createdObj);
    const countCoverAsPage1 = !!(config.cover.enabled && pdfCfg.includePageNumbers && pdfCfg.includeCoverPageNumber);
    const enabledSections = getOrderedEnabledSections(config);

    function runPass(tocMap) {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: isA5 ? "a5" : "a4", compress: true });
      const sectionPages = {};
      const pageMeta = [];
      let y = MT;
      let curHeader = { title: "" };

      function getMarginsForPage(pageNum) {
        if (!isDuplex || pageNum % 2 === 1) {
          return { ml: INNER_M, mr: OUTER_M };
        }
        return { ml: OUTER_M, mr: INNER_M };
      }

      function ml() {
        return getMarginsForPage(doc.getNumberOfPages()).ml;
      }

      function mr() {
        return getMarginsForPage(doc.getNumberOfPages()).mr;
      }

      function registerPage(isCover, headerTitle) {
        pageMeta.push({ isCover: !!isCover, headerTitle: headerTitle || "" });
      }

      function drawRunningHeader(title) {
        const left = ml();
        const right = mr();
        const hy = isA5 ? 10 : 13.5;
        const hLineY = isA5 ? 11.8 : 15.5;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8 * SF);
        doc.setTextColor(...C.muted);
        doc.text(sanitizeText(title || ""), left, hy);
        doc.text(sanitizeText(guideData.home.postcode || guideData.home.town || "UK"), PAGE_W - right, hy, { align: "right" });
        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(left, hLineY, PAGE_W - right, hLineY);
      }

      function newPage(headerTitle) {
        doc.addPage();
        curHeader = { title: headerTitle || curHeader.title };
        registerPage(false, curHeader.title);
        drawRunningHeader(curHeader.title);
        y = MT + (isA5 ? 2 : 3);
      }

      function ensureSpace(neededMm) {
        if (y + neededMm > PAGE_H - MB) {
          newPage(curHeader.title);
        }
      }

      // Smart section start: always fresh page for first section after Contents (B7)
      function startSection(headerTitle, minSpaceMm, forceNewPage) {
        if (forceNewPage) {
          newPage(headerTitle);
          return;
        }
        const remaining = PAGE_H - MB - y;
        if (y <= MT + 8) {
          curHeader = { title: headerTitle };
          return;
        }
        if (remaining < (minSpaceMm || 95) * SS) {
          newPage(headerTitle);
        } else {
          curHeader = { title: headerTitle };
          y += 10 * SS;
        }
      }

      function drawChapterOpener(secId, title, subtitle) {
        const left = ml();
        const right = mr();
        curHeader = { title };
        sectionPages[secId] = doc.getNumberOfPages();

        y += 2 * SS;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(18 * SF);
        doc.setTextColor(...C.ink);
        const titleLines = doc.splitTextToSize(sanitizeText(title), CW);
        doc.text(titleLines, left, y);
        y += titleLines.length * (7.2 * SS) + 1;

        if (subtitle) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9 * SF);
          doc.setTextColor(...C.muted);
          const subLines = doc.splitTextToSize(sanitizeText(subtitle), CW - 6);
          doc.text(subLines, left, y);
          y += subLines.length * (4.2 * SS) + 2.5 * SS;
        }

        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(left, y, PAGE_W - right, y);
        y += 6 * SS;
      }

      function drawSubheading(text) {
        ensureSpace(24 * SS);
        const left = ml();
        const right = mr();
        y += 2.5 * SS;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11.5 * SF);
        doc.setTextColor(...C.ink);
        doc.text(sanitizeText(text), left, y);
        y += 1.8 * SS;
        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(left, y, PAGE_W - right, y);
        y += 4.5 * SS;
      }

      function drawProse(text, isItalic) {
        doc.setFont("helvetica", isItalic ? "italic" : "normal");
        doc.setFontSize(9.5 * SF);
        doc.setTextColor(...(isItalic ? C.muted : C.body));
        const lines = doc.splitTextToSize(sanitizeText(text), CW - 4);
        const h = lines.length * (4.6 * SS);
        ensureSpace(h + 3);
        doc.text(lines, ml(), y);
        y += h + 3 * SS;
      }

      // B3: Wire up isAlert 3rd parameter for urgent warnings (active flood alerts, CO, extreme cold)
      function drawEditorialNote(title, bullets, isAlert) {
        const innerW = CW - 4;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.2 * SF);
        let h = 6 * SS;
        const wrapped = bullets.map((b) => {
          const lines = doc.splitTextToSize(sanitizeText(b), innerW);
          h += lines.length * (4.4 * SS) + 1.4 * SS;
          return lines;
        });

        ensureSpace(h + 4 * SS);
        const left = ml();

        const textX = left;
        let cy = y + 2.5 * SS;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8 * SF);
        doc.setTextColor(...(isAlert ? C.crimson : C.ink));
        const displayTitle = isAlert ? `IMPORTANT: ${title}` : title;
        doc.text(sanitizeText(displayTitle), textX, cy);
        cy += 5 * SS;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.2 * SF);
        doc.setTextColor(...C.body);
        wrapped.forEach((lines) => {
          doc.text(lines, textX, cy);
          cy += lines.length * (4.4 * SS) + 1.4 * SS;
        });

        y += h + 4 * SS;
      }

      // Responsive 2-column on A4, crisp 1-column on A5
      function drawTwoColumnItems(items, isChecklist) {
        const colsPerRow = isA5 ? 1 : 2;
        const itemW = isA5 ? CW : COL_W;

        for (let i = 0; i < items.length; i += colsPerRow) {
          const pair = colsPerRow === 1 ? [items[i]] : [items[i], items[i + 1]].filter(Boolean);

          const measured = pair.map((item) => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.4 * SF);
            const hLines = doc.splitTextToSize(sanitizeText(item.title), itemW - 3);
            let totalH = hLines.length * (4.2 * SS) + 2.5 * SS;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.4 * SF);
            const list = item.steps || item.bullets || item.items || [];
            const bLines = list.map((b) => {
              const prefix = isChecklist ? "" : "- ";
              const lines = doc.splitTextToSize(prefix + sanitizeText(b), itemW - (isChecklist ? 9 : 4));
              totalH += lines.length * (3.8 * SS) + 1.2 * SS;
              return lines;
            });
            return { item, hLines, bLines, totalH: totalH + 3 * SS };
          });

          const rowH = Math.max(...measured.map((m) => m.totalH));
          if (y + rowH > PAGE_H - MB) {
            newPage(curHeader.title);
          }

          const left = ml();
          measured.forEach((m, colIdx) => {
            const x = left + colIdx * (itemW + COL_GUTTER);
            let cy = y;

            doc.setDrawColor(...C.ink);
            doc.setLineWidth(0.5);
            doc.line(x, cy, x + itemW, cy);
            cy += 4.5 * SS;

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.4 * SF);
            doc.setTextColor(...C.ink);
            doc.text(m.hLines, x, cy);
            cy += m.hLines.length * (4.2 * SS) + 1.2 * SS;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.4 * SF);
            doc.setTextColor(...C.body);
            m.bLines.forEach((lines) => {
              if (isChecklist) {
                const boxSz = isA5 ? 2.4 : 2.8;
                doc.setDrawColor(...C.ruleDark);
                doc.setLineWidth(0.3);
                doc.rect(x, cy - (boxSz - 0.3), boxSz, boxSz, "S");
                doc.text(lines, x + (isA5 ? 4.4 : 5), cy);
              } else {
                doc.text(lines, x, cy);
              }
              cy += lines.length * (3.8 * SS) + 1.2 * SS;
            });
          });

          y += rowH + 3.5 * SS;
        }
      }

      // Open-ended Horizontal-Rule Table (auto-scales A4 170mm widths to current CW)
      function drawTable(headers, rows, colWidths) {
        const widths = colWidths
          ? colWidths.map((w) => (w / 170) * CW)
          : headers.map(() => CW / headers.length);
        const pad = isA5 ? 1.5 : 2;

        function drawHeaderRow() {
          const left = ml();
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2 * SF);
          doc.setTextColor(...C.muted);
          let cx = left;
          headers.forEach((h, i) => {
            doc.text(sanitizeText(h), cx + (i === 0 ? 0 : pad), y + 3.5 * SS);
            cx += widths[i];
          });
          doc.setDrawColor(...C.ruleDark);
          doc.setLineWidth(0.45);
          doc.line(left, y + 5.5 * SS, left + CW, y + 5.5 * SS);
          y += 7 * SS;
        }

        function wrapRichSegments(segments, maxWidth) {
          const tokens = [];
          segments.forEach((seg) => {
            const clean = sanitizeText(seg.text || "");
            const parts = clean.split(/(\s+)/);
            const style = seg.bold && seg.italic ? "bolditalic" : (seg.bold ? "bold" : (seg.italic ? "italic" : "normal"));
            parts.forEach((p) => {
              if (p) tokens.push({ text: p, style, bold: !!seg.bold, isSpace: /^\s+$/.test(p) });
            });
          });

          const lines = [];
          let current = [];
          let currentW = 0;

          tokens.forEach((tok) => {
            if (tok.isSpace && current.length === 0) return;
            doc.setFont("helvetica", tok.style);
            const w = doc.getTextWidth(tok.text);
            if (current.length > 0 && !tok.isSpace && currentW + w > maxWidth) {
              while (current.length && current[current.length - 1].isSpace) current.pop();
              lines.push(current);
              current = [tok];
              currentW = w;
            } else {
              current.push(tok);
              currentW += w;
            }
          });
          if (current.length) {
            while (current.length && current[current.length - 1].isSpace) current.pop();
            if (current.length) lines.push(current);
          }
          return lines.length ? lines : [[]];
        }

        ensureSpace(16 * SS);
        drawHeaderRow();

        doc.setFontSize(8.6 * SF);
        rows.forEach((row) => {
          const parsedCells = row.map((cell, i) => {
            const cellMaxW = Math.max(10, widths[i] - pad * 2);
            if (cell && typeof cell === "object" && Array.isArray(cell.segments)) {
              const richLines = wrapRichSegments(cell.segments, cellMaxW);
              return { isRich: true, richLines, lineCount: richLines.length };
            }
            doc.setFont("helvetica", i === 0 ? "bold" : "normal");
            const lines = doc.splitTextToSize(sanitizeText(cell), cellMaxW);
            return { isRich: false, lines, lineCount: lines.length };
          });
          const maxLines = Math.max(1, ...parsedCells.map((c) => c.lineCount));
          const rowH = maxLines * (4.0 * SS) + 3.2 * SS;

          if (y + rowH > PAGE_H - MB) {
            newPage(curHeader.title);
            drawHeaderRow();
          }

          const left = ml();
          let cx = left;
          doc.setFontSize(8.6 * SF);
          parsedCells.forEach((cellObj, i) => {
            const cellX = cx + (i === 0 ? 0 : pad);
            if (cellObj.isRich) {
              const lineStep = 4.0 * SS;
              cellObj.richLines.forEach((tokLine, lineIdx) => {
                let tx = cellX;
                const ty = y + 3.6 * SS + lineIdx * lineStep;
                tokLine.forEach((tok) => {
                  doc.setFont("helvetica", tok.style);
                  doc.setTextColor(...(tok.bold ? C.ink : C.body));
                  doc.text(tok.text, tx, ty);
                  tx += doc.getTextWidth(tok.text);
                });
              });
            } else {
              doc.setFont("helvetica", i === 0 ? "bold" : "normal");
              doc.setTextColor(...(i === 0 ? C.ink : C.body));
              doc.text(cellObj.lines, cellX, y + 3.6 * SS);
            }
            cx += widths[i];
          });

          doc.setDrawColor(...C.rule);
          doc.setLineWidth(0.2);
          doc.line(left, y + rowH, left + CW, y + rowH);
          y += rowH;
        });
        y += 5 * SS;
      }

      function drawImageFrame(dataUrl, format, caption, heightMm, xPos, widthMm) {
        if (!dataUrl) return;
        const left = ml();
        const x = xPos !== undefined ? xPos : left;
        const w = widthMm !== undefined ? widthMm : CW;
        const h = (heightMm || 86) * (isA5 ? 0.72 : 1.0);
        if (xPos === undefined) ensureSpace(h + 11 * SS);
        const drawX = xPos !== undefined ? x : ml();
        try {
          doc.addImage(dataUrl, format || "PNG", drawX, y, w, h);
          doc.setDrawColor(...C.ruleDark);
          doc.setLineWidth(0.3);
          doc.rect(drawX, y, w, h, "S");
          if (xPos === undefined) {
            y += h + 3.5 * SS;
            if (caption) {
              doc.setFont("helvetica", "italic");
              doc.setFontSize(8 * SF);
              doc.setTextColor(...C.muted);
              const capLines = doc.splitTextToSize(sanitizeText(caption), CW);
              doc.text(capLines, drawX, y);
              y += capLines.length * (3.8 * SS) + 2;
            }
          }
        } catch (_) {}
      }

      // ================================================================
      // 1. COVER PAGE (Optional — Optional Page Number)
      // ================================================================
      if (config.cover.enabled) {
        registerPage(true, "");
        const left = ml();
        const right = mr();

        if (config.cover.graphicMode === "fullpage" && media.coverImg) {
          try {
            doc.addImage(media.coverImg, "JPEG", 0, 0, PAGE_W, PAGE_H);
          } catch (_) {}
        }

        const logoSize = (config.cover.logoSizeMm || 34) * (isA5 ? 0.72 : 1.0);
        const pos = config.cover.logoPosition || "top-right";
        const topLogoY = isA5 ? 12 : 18;
        if (config.cover.graphicMode === "logo" && media.coverImg) {
          let lx = left, ly = topLogoY;
          if (pos === "top-left") { lx = left; ly = topLogoY; }
          else if (pos === "top-center") { lx = (PAGE_W - logoSize) / 2; ly = topLogoY; }
          else if (pos === "top-right") { lx = PAGE_W - right - logoSize; ly = topLogoY; }
          else if (pos === "bottom-left") { lx = left; ly = PAGE_H - (isA5 ? 44 : 60) - logoSize; }
          else if (pos === "bottom-center") { lx = (PAGE_W - logoSize) / 2; ly = PAGE_H - (isA5 ? 44 : 60) - logoSize; }
          else if (pos === "bottom-right") { lx = PAGE_W - right - logoSize; ly = PAGE_H - (isA5 ? 44 : 60) - logoSize; }
          try {
            doc.addImage(media.coverImg, "JPEG", lx, ly, logoSize, logoSize);
          } catch (_) {}
        }

        const isTopLogo = config.cover.graphicMode === "logo" && (pos === "top-left" || pos === "top-center" || pos === "top-right");
        let cy = isTopLogo ? Math.max(isA5 ? 34 : 48, topLogoY + logoSize + (isA5 ? 9 : 13)) : (isA5 ? 28 : 40);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(isA5 ? 22 : 30);
        doc.setTextColor(...C.ink);
        const titleLines = doc.splitTextToSize(sanitizeText(config.cover.title || "Household Emergency Book"), CW - 4);
        doc.text(titleLines, left, cy);
        cy += titleLines.length * (isA5 ? 8.5 : 11.5) + (isA5 ? 3 : 4);

        if (config.cover.subtitle) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(isA5 ? 9.2 : 11);
          doc.setTextColor(...C.body);
          const subLines = doc.splitTextToSize(sanitizeText(config.cover.subtitle), CW - 6);
          doc.text(subLines, left, cy);
          cy += subLines.length * (isA5 ? 4.4 : 5.4) + (isA5 ? 6 : 9);
        }

        const locBoxH = isA5 ? 22 : 27;
        doc.setFillColor(255, 255, 255);
        doc.rect(left, cy, CW, locBoxH, "F");
        doc.setDrawColor(...C.ink);
        doc.setLineWidth(0.6);
        doc.line(left, cy, left + CW, cy);
        doc.setLineWidth(0.25);
        doc.line(left, cy + locBoxH, left + CW, cy + locBoxH);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.2 * SF);
        doc.setTextColor(...C.muted);
        doc.text(guideData.home.isTownCentre ? "Prepared for (town or city centre)" : "Prepared for", left, cy + (isA5 ? 5.2 : 6.5));

        doc.setFont("helvetica", "bold");
        doc.setFontSize(isA5 ? 11.5 : 14);
        doc.setTextColor(...C.ink);
        doc.text(sanitizeText(guideData.home.label), left, cy + (isA5 ? 11.8 : 14.5));

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.2 * SF);
        doc.setTextColor(...C.body);
        doc.text(
          sanitizeText(`Coordinates: ${guideData.home.lat.toFixed(5)} N, ${Math.abs(guideData.home.lon).toFixed(5)} ${guideData.home.lon < 0 ? "W" : "E"}  |  ${guideData.home.council || "UK"}`),
          left,
          cy + (isA5 ? 17.8 : 22)
        );
        cy += locBoxH + (isA5 ? 8 : 11);

        const qjCards = [
          { q: "Something just happened?", sec: "first10" },
          { q: "Need local help or numbers?", sec: "localDirectory" },
          { q: "Getting to loved ones?", sec: "routes" }
        ].filter((c) => !!config.sections[c.sec]);

        if (qjCards.length > 0) {
          const gap = isA5 ? 3.5 : 5;
          const cardW = (CW - gap * (qjCards.length - 1)) / qjCards.length;
          const cardH = isA5 ? 20 : 24;
          qjCards.forEach((card, i) => {
            const cx = left + i * (cardW + gap);
            doc.setFillColor(255, 255, 255);
            doc.rect(cx, cy, cardW, cardH, "F");
            doc.setDrawColor(...C.crimson);
            doc.setLineWidth(0.8);
            doc.line(cx, cy, cx + cardW, cy);
            doc.setDrawColor(...C.rule);
            doc.setLineWidth(0.25);
            doc.line(cx, cy + cardH, cx + cardW, cy + cardH);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.0 * SF);
            doc.setTextColor(...C.ink);
            const qLines = doc.splitTextToSize(card.q, cardW - 2);
            doc.text(qLines, cx, cy + (isA5 ? 6 : 7.5));

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.5 * SF);
            doc.setTextColor(...C.ink);
            const pg = tocMap && tocMap[card.sec];
            doc.text(pg ? `Turn to page ${pg}` : "See contents", cx, cy + cardH - 3.5);
          });
        }

        // Bottom Colophon
        const fy = PAGE_H - (isA5 ? 27 : 34);
        doc.setFillColor(255, 255, 255);
        doc.rect(left, fy, CW, isA5 ? 19 : 22, "F");
        doc.setDrawColor(...C.ink);
        doc.setLineWidth(0.45);
        doc.line(left, fy, left + CW, fy);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.6 * SF);
        doc.setTextColor(...C.ink);
        doc.text("Emergency: 999 or 112   |   NHS urgent advice: 111   |   Power cut: 105", left, fy + (isA5 ? 5.2 : 6.5));

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.0 * SF);
        doc.setTextColor(...C.muted);
        doc.text("Keep this copy where everyone in your household can find it. Review and reprint annually.", left, fy + (isA5 ? 10.2 : 12.2));

        const colophonMeta = [`v${appVersion}`];
        if (pdfCfg.includeCreationDate) {
          colophonMeta.push(`Created ${creationDateStr}`);
          if (pdfCfg.includeReviewDate) colophonMeta.push(`Review by ${reviewDateStr}`);
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.0 * SF);
        doc.setTextColor(...C.body);
        doc.text(sanitizeText(colophonMeta.join("   |   ")), left, fy + (isA5 ? 15.2 : 18));

        doc.addPage();
        registerPage(false, "Contents");
        drawRunningHeader("Contents");
        y = MT + (isA5 ? 2 : 3);
      } else {
        registerPage(false, "Contents");
        drawRunningHeader("Contents");
        y = MT + (isA5 ? 2 : 3);
      }

      // ================================================================
      // 2. TABLE OF CONTENTS (Respects Custom Section Order)
      // ================================================================
      const tocLeft = ml();
      const tocRight = mr();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20 * SF);
      doc.setTextColor(...C.ink);
      doc.text("Contents", tocLeft, y);
      y += 6 * SS;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2 * SF);
      doc.setTextColor(...C.muted);
      doc.text(sanitizeText(`${config.cover.title || "Household Emergency Book"}  |  ${guideData.home.label}`), tocLeft, y);
      y += 6 * SS;
      doc.setDrawColor(...C.ruleDark);
      doc.setLineWidth(0.45);
      doc.line(tocLeft, y, PAGE_W - tocRight, y);
      y += 7 * SS;

      enabledSections.forEach((sec, idx) => {
        ensureSpace(9 * SS);
        const l = ml();
        const r = mr();
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5 * SF);
        doc.setTextColor(...C.ink);
        doc.text(String(idx + 1).padStart(2, "0"), l, y);
        doc.text(sanitizeText(sec.title), l + (isA5 ? 8 : 10), y);

        const pg = tocMap && tocMap[sec.id];
        if (pg && pdfCfg.includePageNumbers) {
          doc.setFont("helvetica", "normal");
          doc.setTextColor(...C.body);
          doc.text(String(pg), PAGE_W - r, y, { align: "right" });
        }

        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.2);
        doc.line(l, y + 2.4 * SS, PAGE_W - r, y + 2.4 * SS);
        y += 7.8 * SS;
      });

      y += 6 * SS;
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
      // 3. CHAPTERS (Rendered in Custom Section Order; First Section Always Starts Fresh Page — B7)
      // ================================================================
      enabledSections.forEach((sec, secIdx) => {
        const isFirstChapter = secIdx === 0;
        const id = sec.id;

        if (id === "first10") {
          startSection("The first 10 minutes", 95, true);
          drawChapterOpener("first10", "The first 10 minutes", "Immediate life-safety actions when an emergency begins.");
          drawTwoColumnItems(window.HEB.DATA.FIRST_10_MINUTES, false);
        } else if (id === "firstAid") {
          const fam = window.HEB.DATA.FIRST_AID_METADATA;
          startSection("First aid", 95, isFirstChapter);
          drawChapterOpener(
            "firstAid",
            `First aid (Retrieved ${fam.retrievedDate})`,
            `Source: ${fam.source}. Call 999 or 112 immediately for life-threatening emergencies.`
          );
          drawTwoColumnItems(window.HEB.DATA.FIRST_AID_GUIDES, false);
        } else if (id === "localDirectory") {
          startSection("Local area and emergency directory", 125, isFirstChapter);
          drawChapterOpener("localDirectory", "Local area, maps, and emergency directory", `Hyper-local services, statutory numbers, utility codes, and FM radio frequencies for ${guideData.home.label}.`);

          if (media.localMap) {
            drawImageFrame(media.localMap, "PNG", "Local street map: Home, Hospital (H), Pharmacy (Rx), Water source (W).", 86);
          }

          drawSubheading("National and regional UK emergency numbers");
          const natRows = window.HEB.DATA.UK_NATIONAL_NUMBERS.map((n) => [n.service, n.number, n.note]);
          if (guideData.regional) {
            natRows.push(["Electricity network", guideData.regional.dno, guideData.regional.dnoReporting]);
            natRows.push(["Water company", guideData.regional.water, "Mains water supply and leaks"]);
            natRows.push([
              guideData.regional.floodAuthority,
              guideData.regional.floodPhone,
              guideData.regional.floodWeb ? `24/7 flood advice (${guideData.regional.floodWeb})` : "24/7 flood warnings and advice"
            ]);
            natRows.push(["BBC Local Radio", guideData.regional.bbcLocal, "County flood, road, and utility updates"]);
            natRows.push(["National Emergency Radio", guideData.regional.bbcNational, "Power-resilient national broadcasts"]);
          }
          drawTable(["Service", "Number / frequency", "Notes"], natRows, [44, 52, 74]);

          const dnoCode = guideData.dnoLookup && guideData.dnoLookup.code ? guideData.dnoLookup.code : "";
          const rotaCode = config.rotaBlockCode || "";
          drawSubheading("Key household utility codes (where to find them)");
          drawTable(
            ["Utility", "Code / reference", "Purpose & where to find it"],
            window.HEB.DATA.UK_UTILITY_CODES.map((u) => {
              const baseText = `${u.purpose} Find it: ${u.whereToFind}`;
              let codeVal = "";
              if (u.code.startsWith("DNO") && dnoCode) codeVal = dnoCode;
              else if (u.code.startsWith("Rota block") && rotaCode) codeVal = rotaCode;
              if (!codeVal) return [u.utility, u.code, baseText];
              return [
                u.utility,
                u.code,
                {
                  segments: [
                    { text: `${baseText} Your code is: `, bold: false },
                    { text: codeVal, bold: true },
                    { text: ". ", bold: false },
                    { text: "Double-check this using your electricity bill.", italic: true }
                  ]
                }
              ];
            }),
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
            (osm.hospitals || []).forEach((h) => serviceRows.push(["Hospital" + (h.emergency ? " (A&E)" : ""), h.name, `${fmtDist(h.distMi, h.distKm)} ${h.compass}`, h.phone || h.address || "-"]));
            (osm.gps || []).slice(0, 4).forEach((g) => serviceRows.push(["GP / Clinic", g.name, `${fmtDist(g.distMi, g.distKm)} ${g.compass}`, g.phone || g.address || "-"]));
            (osm.pharmacies || []).slice(0, 4).forEach((p) => serviceRows.push(["Pharmacy", p.name, `${fmtDist(p.distMi, p.distKm)} ${p.compass}`, p.openingHours || p.phone || p.address || "-"]));
            (osm.policeStations || []).slice(0, 2).forEach((p) => serviceRows.push(["Police station", p.name, `${fmtDist(p.distMi, p.distKm)} ${p.compass}`, p.address || "101 / 999"]));
            (osm.fireStations || []).slice(0, 2).forEach((f) => serviceRows.push(["Fire station", f.name, `${fmtDist(f.distMi, f.distKm)} ${f.compass}`, f.address || "999"]));

            if (serviceRows.length) {
              drawSubheading("Nearest mapped services (OpenStreetMap)");
              drawTable(["Type", "Name", "Distance", "Details"], serviceRows, [30, 56, 25, 59]);
            }
          }
        } else if (id === "hazards") {
          const ringLabel = isKm ? "2, 5, and 10 km" : "2, 5, and 10 mile";
          startSection("Hazards, flood risk, and shelter", 125, isFirstChapter);
          drawChapterOpener("hazards", "Hazards, flood risk, and shelter zones", `Concentric ${ringLabel} range rings, ONR nuclear and industrial sites, prevailing wind, and flood gauges.`);

          if (media.hazardMap) {
            drawImageFrame(media.hazardMap, "PNG", `Wider area hazard map with ${ringLabel} range rings around home.`, 88);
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
              guideData.nuclearSites.map((n) => [n.name, n.type, `${fmtDist(n.distMi, n.distKm)} ${n.compass}`, n.downwindNote]),
              [42, 44, 28, 56]
            );
          }

          if (guideData.overpass && guideData.overpass.hazards && guideData.overpass.hazards.length) {
            drawSubheading("Nearby industrial, power, and storage facilities");
            drawTable(
              ["Facility", "Category", "Distance and bearing"],
              guideData.overpass.hazards.map((h) => [h.name, h.kind, `${fmtDist(h.distMi, h.distKm)} ${h.compass}`]),
              [72, 62, 36]
            );
          }

          if (guideData.flood) {
            drawSubheading("Flood monitoring and water gauges");
            const floodNote = guideData.flood.status === "live"
              ? `Live Environment Agency flood monitoring checked: ${guideData.flood.activeAlerts.length} active alert(s) and ${guideData.flood.stations.length} nearby river/sea gauge(s) within ${isKm ? `${guideData.flood.radiusKm || 10} km` : `${((guideData.flood.radiusKm || 10) * 0.621371).toFixed(1)} miles`}.`
              : guideData.flood.note;
            drawProse(floodNote, false);
            if (guideData.flood.portalUrl) {
              drawProse(`Official flood portal: ${guideData.flood.portalUrl}`, true);
            }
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
                guideData.flood.stations.map((s) => [s.label, s.riverName || s.town || "-", (s.distMi || s.distKm) ? fmtDist(s.distMi, s.distKm) : "-"]),
                [72, 66, 32]
              );
            }
          }
        } else if (id === "procedures") {
          startSection("Specific UK emergency procedures", 95, isFirstChapter);
          drawChapterOpener("procedures", "Specific UK emergency procedures", "Structured action plans tailored for UK infrastructure and hazards.");
          drawTwoColumnItems(window.HEB.DATA.UK_PROCEDURES, false);
        } else if (id === "waterFood") {
          startSection("Water, food, and sanitation", 110, isFirstChapter);
          drawChapterOpener("waterFood", "Water, food, and sanitation", "Nearby potential water sources, 2-step purification diagrams, and off-grid sanitation.");

          if (guideData.overpass && guideData.overpass.waterSources && guideData.overpass.waterSources.length) {
            drawSubheading("Nearest mapped potential water sources");
            drawTable(
              ["Location / name", "Type", "Distance and bearing"],
              guideData.overpass.waterSources.map((w) => [w.name, w.kind, `${fmtDist(w.distMi, w.distKm)} ${w.compass}`]),
              [72, 60, 38]
            );
          }

          drawSubheading("Making water safe to drink (technical diagrams)");
          if (media.filterImg || media.tarpImg) {
            const diagH = isA5 ? 40 : 54;
            ensureSpace((isA5 ? diagH * 0.72 : diagH) + 14);
            const left = ml();
            if (media.filterImg) drawImageFrame(media.filterImg, "JPEG", "", 54, left, COL_W);
            if (media.tarpImg) drawImageFrame(media.tarpImg, "JPEG", "", 54, left + COL_W + COL_GUTTER, COL_W);
            y += 54 * (isA5 ? 0.72 : 1.0) + 4 * SS;
            doc.setFont("helvetica", "italic");
            doc.setFontSize(7.8 * SF);
            doc.setTextColor(...C.muted);
            doc.text("Diagram A: Layered bottle filter (boil/disinfect).", left, y);
            doc.text("Diagram B: Rainwater collection tarp.", left + COL_W + COL_GUTTER, y);
            y += 6 * SS;
          }

          window.HEB.DATA.WATER_FOOD_GUIDE.purificationSteps.forEach((st) => {
            drawEditorialNote(st.step, [st.detail], false);
          });

          drawSubheading("Off-grid sanitation and hygiene");
          drawEditorialNote("Toilet and hygiene without mains water", window.HEB.DATA.WATER_FOOD_GUIDE.sanitationNotes, false);
        } else if (id === "warmthRadio") {
          startSection("Warmth, light, and emergency radio", 95, isFirstChapter);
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
        } else if (id === "cmoScripts") {
          const cmo = window.HEB.DATA.UK_CMO_SCRIPTS;
          startSection("UK Government power outage radio scripts", 100, isFirstChapter);
          drawChapterOpener("cmoScripts", "UK Government power outage radio scripts", "Official public health advice from the 4 UK Chief Medical Officers (GOV.UK, Open Government Licence v3.0).");
          drawProse(cmo.attribution, true);
          cmo.scripts.forEach((sc) => {
            drawSubheading(sc.title);
            drawProse(`"${sc.opening}"`, true);
            drawEditorialNote("Key guidance from this broadcast", sc.points, sc.title.toLowerCase().includes("cold"));
          });
        } else if (id === "routes") {
          startSection("Routes to loved ones", 125, isFirstChapter);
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
                  ["Walking distance", isKm ? "Adult pace (~5 km/h)" : "Adult pace (~3 mph)", isKm ? "Family pace (~3 km/h)" : "Family pace (~2 mph)", "Route basis"],
                  [[fmtDist(w.distMi, w.distKm), w.adultWalkTime, w.familyWalkTime, w.isFallback ? "Straight-line est." : "OSM Foot (no motorways)"]],
                  [38, 42, 42, 48]
                );
                const wMap = media.routeMaps[idx] && media.routeMaps[idx].walkingMap;
                if (wMap) {
                  drawImageFrame(wMap, "PNG", `Walking route from home to ${entry.dest.customName} (${fmtDistLong(w.distMi, w.distKm)}).`, 74);
                }
                if (w.stopovers && w.stopovers.length) {
                  drawSubheading("Multi-day walking stages");
                  drawTable(
                    ["Stage", "Cumulative distance", "Suggested stopover area"],
                    w.stopovers.map((s) => {
                      const stopDist = isKm ? (s.cumKm || `${(parseFloat(s.cumMiles) * 1.60934).toFixed(1)} km`) : s.cumMiles;
                      return [s.day, stopDist, s.note];
                    }),
                    [24, 36, 110]
                  );
                }
                if (w.milestones && w.milestones.length) {
                  drawSubheading("Key walking waypoints");
                  drawTable(
                    [isKm ? "Km" : "Mile", "Direction / road / path", "Leg"],
                    w.milestones.map((m) => [
                      isKm ? (m.atKm || (parseFloat(m.atMile) * 1.60934).toFixed(1)) : m.atMile,
                      m.instruction,
                      fmtDist(m.legMi, m.legKm)
                    ]),
                    [18, 128, 24]
                  );
                }
              }

              if (entry.driving) {
                const d = entry.driving;
                drawSubheading(`Driving route to ${entry.dest.customName}`);
                drawTable(
                  ["Driving distance", "Typical drive time", "Route basis"],
                  [[fmtDist(d.distMi, d.distKm), d.driveTime, d.isFallback ? "Straight-line est." : "OSM Road Network"]],
                  [50, 52, 68]
                );
                const dMap = media.routeMaps[idx] && media.routeMaps[idx].drivingMap;
                if (dMap) {
                  drawImageFrame(dMap, "PNG", `Driving route from home to ${entry.dest.customName} (${fmtDistLong(d.distMi, d.distKm)}).`, 66);
                }
              }
            });
          }
        } else if (id === "weather") {
          startSection("Local weather profile and 10-year extremes", 100, isFirstChapter);
          drawChapterOpener("weather", "Local weather profile and 10-year extremes", "Historical local weather extremes (Open-Meteo 10-year archive) and annual kit check schedule.");

          if (guideData.weather) {
            const w = guideData.weather;
            drawTable(
              ["Metric (10-year local archive)", "Recorded value", "Date / context"],
              [
                ["Highest daily temperature", `${w.maxTempC} C`, w.maxTempDate],
                ["Lowest daily temperature", `${w.minTempC} C`, w.minTempDate],
                ["Wettest single day", `${w.maxRainMm} mm`, w.maxRainDate],
                ["Strongest daily wind speed", fmtWind(w.maxWindMph), w.maxWindDate],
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
        } else if (id === "checklists") {
          startSection("Preparedness checklists", 100, isFirstChapter);
          drawChapterOpener("checklists", "Preparedness checklists", "Tick off items as you assemble your 72-hour household supplies (aligned with British Red Cross and UK Gov Prepare).");
          drawEditorialNote("Household planning tips (British Red Cross 72-hour guide)", window.HEB.DATA.RED_CROSS_PLAN_TIPS, false);
          drawTwoColumnItems(window.HEB.DATA.CHECKLISTS, true);
        } else if (id === "dataSourcesList") {
          startSection("Data sources and reference URLs", 90, isFirstChapter);
          drawChapterOpener("dataSourcesList", "Data sources and reference URLs", "Public UK APIs, statutory registries, and official publications used to assemble this handbook.");
          const srcRows = (guideData.activeSourceObjects || []).map((ds) => [ds.name, ds.kind, ds.url]);
          drawTable(["Source", "Type", "Reference URL"], srcRows, [50, 32, 88]);
        } else if (id === "extras") {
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
              ["Nearest mapped hospital", nearestHosp ? `${nearestHosp.name} (${fmtDist(nearestHosp.distMi, nearestHosp.distKm)} ${nearestHosp.compass})` : "Check Local Directory"],
              ["BBC Local Radio (FM)", guideData.regional ? guideData.regional.bbcLocal : "Regional BBC Local Radio (92-105 FM)"],
              ["National Emergency Radio (FM)", guideData.regional ? guideData.regional.bbcNational : window.HEB.DATA.BBC_NATIONAL_EMERGENCY_RADIO]
            ],
            [60, 110]
          );

          const extrasDnoCode = guideData.dnoLookup && guideData.dnoLookup.code ? guideData.dnoLookup.code : "";
          const extrasRotaCode = config.rotaBlockCode || "";
          drawSubheading("Household meeting plan, utility shut-offs, and account codes (write in by hand)");
          drawTable(
            ["Item", "Write in location, code, or contact"],
            [
              ["Water stopcock location", ""],
              ["Fuse box / consumer unit location", ""],
              ["Gas shut-off valve location", ""],
              ["Power: Electricity Supply Number (MPAN)", ""],
              ["Power: DNO code (first 2 digits of MPAN)", extrasDnoCode ? `${extrasDnoCode} (Verify using your electricity bill)` : ""],
              ["Power: Rota block code (planned rolling outages)", extrasRotaCode ? `${extrasRotaCode} (Verify using your electricity bill)` : ""],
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
          const cardsPerRow = isA5 ? 1 : 2;
          for (let idx = 0; idx < 4; idx++) {
            if (isA5 && idx === 2) {
              newPage("Cut-out wallet emergency cards");
            }
            const localIdx = isA5 ? (idx % 2) : idx;
            const col = localIdx % cardsPerRow;
            const row = Math.floor(localIdx / cardsPerRow);
            const left = ml();
            const cx = isA5 ? left + (CW - cardW) / 2 : left + col * (cardW + 8);
            const cy = y + row * (cardH + (isA5 ? 12 : 10));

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
      });

      // ================================================================
      // 4. OPTIONAL HOUSEHOLD NOTES PAGES (Lined, Grid, or Blank)
      // ================================================================
      const notesPages = Math.max(0, Math.min(2, pdfCfg.blankNotesPages || 0));
      const notesStyle = ["lined", "grid", "blank"].includes(pdfCfg.blankNotesStyle) ? pdfCfg.blankNotesStyle : "lined";
      for (let np = 0; np < notesPages; np++) {
        newPage("Household notes");
        if (np === 0) {
          drawChapterOpener("notes", "Household notes", "Record local neighbour contacts, pet care plans, medication schedules, or spare-key holders.");
        } else {
          drawSubheading("Household notes (continued)");
        }
        const left = ml();
        const right = mr();
        const areaRight = PAGE_W - right;
        const areaTop = y + 4;
        const areaBottom = PAGE_H - MB - 2;
        if (notesStyle === "lined") {
          const lineGap = isA5 ? 7.0 : 8.5;
          doc.setDrawColor(...C.rule);
          doc.setLineWidth(0.22);
          let ly = areaTop;
          while (ly < areaBottom) {
            doc.line(left, ly, areaRight, ly);
            ly += lineGap;
          }
        } else if (notesStyle === "grid") {
          const step = 5.0;
          const cols = Math.floor((areaRight - left) / step);
          const rows = Math.floor((areaBottom - areaTop) / step);
          const gridW = cols * step;
          const gridH = rows * step;
          const gx0 = left + ((areaRight - left) - gridW) / 2;
          doc.setDrawColor(...C.rule);
          doc.setLineWidth(0.18);
          for (let r = 0; r <= rows; r++) {
            const ly = areaTop + r * step;
            doc.line(gx0, ly, gx0 + gridW, ly);
          }
          for (let c = 0; c <= cols; c++) {
            const lx = gx0 + c * step;
            doc.line(lx, areaTop, lx, areaTop + gridH);
          }
        }
      }

      // ================================================================
      // 5. FOOTERS (App Version + Optional Creation/Review Dates + Page Numbers)
      // ================================================================
      const totalPages = doc.getNumberOfPages();
      const numberedTotal = countCoverAsPage1 ? totalPages : (config.cover.enabled ? totalPages - 1 : totalPages);

      for (let p = 1; p <= totalPages; p++) {
        const meta = pageMeta[p - 1];
        const { ml: left, mr: right } = getMarginsForPage(p);
        if (meta && meta.isCover) {
          if (countCoverAsPage1) {
            doc.setPage(p);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.0 * SF);
            doc.setTextColor(...C.body);
            doc.text(`Page 1 of ${numberedTotal}`, PAGE_W - right, PAGE_H - (isA5 ? 11.8 : 16), { align: "right" });
          }
          continue;
        }

        doc.setPage(p);
        const ruleY = PAGE_H - (isA5 ? 12 : 15);
        const textY = PAGE_H - (isA5 ? 8 : 10);
        doc.setDrawColor(...C.rule);
        doc.setLineWidth(0.25);
        doc.line(left, ruleY, PAGE_W - right, ruleY);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.6 * SF);
        doc.setTextColor(...C.muted);

        const footerParts = [sanitizeText(config.cover.title || "Household Emergency Book"), `v${appVersion}`];
        if (pdfCfg.includeCreationDate) {
          footerParts.push(`Created ${creationDateStr}`);
          if (pdfCfg.includeReviewDate && !isA5) {
            footerParts.push(`Review ${reviewDateStr}`);
          }
        }
        doc.text(footerParts.join("  |  "), left, textY);

        if (pdfCfg.includePageNumbers) {
          const displayNum = countCoverAsPage1 ? p : (config.cover.enabled ? p - 1 : p);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(...C.body);
          doc.text(`Page ${displayNum} of ${numberedTotal}`, PAGE_W - right, textY, { align: "right" });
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
    const isMono = !!(config.pdf && config.pdf.monochrome);
    const G = window.HEB.GRAPHICS;

    let coverImg = null;
    if (config.cover.enabled && config.cover.graphicMode !== "none") {
      const srcUrl = G.getGraphicDataUrl(
        config.cover.graphicMode,
        config.cover.graphicMode === "fullpage" ? config.cover.fullPageGraphicId : config.cover.logoGraphicId,
        config.cover.customImageDataUrl
      );
      if (srcUrl) {
        if (config.cover.graphicMode === "fullpage") {
          const safeOpacity = Math.max(0.05, Math.min(0.45, (config.cover.fullPageOpacity || 18) / 100));
          coverImg = await G.rasterizeImageToPng(srcUrl, 1050, 1485, safeOpacity, isMono);
        } else {
          coverImg = await G.rasterizeImageToPng(srcUrl, 480, 480, 1, isMono);
        }
      }
    }

    const maybeGrey = (url, fmt) => (isMono && url ? G.toGreyscaleDataUrl(url, fmt) : Promise.resolve(url || ""));
    const [localMap, hazardMap, filterImg, tarpImg, routeMaps] = await Promise.all([
      maybeGrey(guideData.maps && guideData.maps.local, "PNG"),
      maybeGrey(guideData.maps && guideData.maps.hazards, "PNG"),
      maybeGrey(G.getDiagramDataUrl("water-filter"), "JPEG"),
      maybeGrey(G.getDiagramDataUrl("rain-tarp"), "JPEG"),
      Promise.all((guideData.routes || []).map(async (rt) => ({
        walkingMap: await maybeGrey(rt.walkingMap, "PNG"),
        drivingMap: await maybeGrey(rt.drivingMap, "PNG")
      })))
    ]);

    const doc = await buildPdfDocument(guideData, config, {
      coverImg,
      localMap,
      hazardMap,
      filterImg,
      tarpImg,
      routeMaps
    });

    const slug = (guideData.home.postcode || guideData.home.town || "uk")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const sizeSlug = config.pdf && config.pdf.pageSize === "a5" ? "a5" : "a4";
    const dateSlug = new Date().toISOString().slice(0, 10);
    doc.save(`emergency-book-${slug}-${sizeSlug}-${dateSlug}.pdf`);
  }

  window.HEB.PDF = {
    exportPdfBook
  };
})();
