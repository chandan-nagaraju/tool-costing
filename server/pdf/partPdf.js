const PDFDocument = require("pdfkit");

const MACH_COL_LABELS = {
  roughMachining: "Rough Mach.",
  surfaceGrinding: "Surf.Grind",
  coordinateDrilling: "Coord.Drill",
  benchWork: "Bench Work",
  heatTreatment: "Heat Treat",
  heatTreatment2: "Heat Treat 2",
  sg2: "SG2",
  cg: "CG",
  cuttingCharge: "Cutting Ch.",
  edm: "EDM",
  wedm: "WEDM",
  lathe: "Lathe",
  cncMilling: "CNC Mill",
  surfaceFinish: "Surf.Finish",
  jigBoring: "Jig Boring",
};

function money(v) {
  return `₹ ${Number(v || 0).toFixed(2)}`;
}

function fit(str, maxLen) {
  const s = String(str ?? "");
  return s.length > maxLen ? s.slice(0, maxLen - 1) + "." : s;
}

/**
 * Builds a PDF buffer (A4 landscape) with one page per tool + summary page.
 * @param {{ part: { partName: string, annualVolume: number }, tools: Array }} payload
 * @returns {Promise<Buffer>}
 */
function buildPartPdfBuffer(payload) {
  const { part = {}, tools = [], skipSummary = false } = payload;
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 16,
      bufferPages: true,
    });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const fs = 7;
    const fsSmall = 6;
    const rowH = 14;
    const tableLeft = 16;

    doc.fontSize(fs);

    if (tools.length > 0) {
      tools.forEach((tool, idx) => {
        if (idx > 0) doc.addPage({ size: "A4", layout: "landscape", margin: 16 });

      const computed = tool.computed || {};
      const totals = computed.totals || tool.totals || {};
      const header = tool.header || {};

      doc.fontSize(11).font("Helvetica-Bold").text(`Tool Sheet: ${tool.toolName}`, { continued: false });
      doc.fontSize(9).font("Helvetica").text(`Tool Type: ${tool.toolType || ""}`, { continued: false });
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 1 – HEADER BLOCK", { continued: false });
      doc.fontSize(fs).font("Helvetica");
      const headerRows = [
        ["Part Description", header.partDescription || ""],
        ["Tool Type", header.toolType || ""],
        ["Tool Size (L*B*H)", header.toolSize || ""],
        ["Press Type / Tonnage", header.pressTypeTonnage || ""],
        ["Tool Life", header.toolLife || ""],
        ["Sheet Thickness", header.sheetThickness || ""],
        ["Unit", header.unit || ""],
        ["SS Buyer", header.ssBuyer || ""],
        ["Development Referred By", header.developmentReferredBy || ""],
        ["Quote By", header.quoteBy || ""],
        ["Supplier", header.supplier || ""],
      ];
      headerRows.forEach(([k, v]) => {
        doc.text(`${k}: ${v}`, { continued: false });
      });
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 2 – RAW MATERIAL TABLE (A)", { continued: false });
      doc.fontSize(fsSmall).font("Helvetica");
      const rmRows = computed.rawMaterialRows || [];
      const rmHeaders = ["S.No", "Item Desc", "Mat.Grade", "Dia", "L", "B", "T", "Qty", "Wt+5%", "Rate/kg", "Mat.Cost"];
      let y = doc.y;
      const colWidths = [22, 70, 42, 28, 36, 36, 28, 24, 48, 40, 52];
      doc.font("Helvetica-Bold");
      colWidths.forEach((w, i) => {
        doc.text(fit(rmHeaders[i], 10), tableLeft + colWidths.slice(0, i).reduce((a, b) => a + b, 0), y, { width: w, align: i === 0 ? "center" : "left" });
      });
      y += rowH;
      doc.font("Helvetica");
      rmRows.forEach((r, i) => {
        const row = [
          i + 1,
          r.itemDescription || "",
          r.materialGrade || "",
          r.diaMm ?? "",
          r.lengthMm ?? "",
          r.breadthMm ?? "",
          r.thickMm ?? "",
          r.qty ?? "",
          Number(r.weightKgWithExtra || 0).toFixed(2),
          Number(r.ratePerKg || 0).toFixed(2),
          money(r.materialCost),
        ];
        row.forEach((cell, c) => {
          const x = tableLeft + colWidths.slice(0, c).reduce((a, b) => a + b, 0);
          doc.text(fit(String(cell), 12), x, y, { width: colWidths[c], align: c === 0 ? "center" : "right" });
        });
        y += rowH;
      });
      doc.font("Helvetica-Bold").text(`Total RM Cost (A): ${money(totals.totalRmCostA)}`, tableLeft, y + 4, { continued: false });
      doc.y = y + rowH + 12;
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 3 – CONVERSION COST DETAILS (B)", { continued: false });
      doc.fontSize(fsSmall).font("Helvetica");
      const mach = computed.machining || {};
      const cols = (mach.columns || []).map((k) => ({ key: k, label: MACH_COL_LABELS[k] || k }));
      const mRows = mach.rows || [];
      const rates = tool.rates || computed.rates || {};
      if (cols.length > 0) {
        const mColW = Math.min(44, (doc.page.width - doc.page.margins.left - doc.page.margins.right - 30) / (cols.length + 1));
        const mWidths = [24, ...cols.map(() => mColW)];
        y = doc.y;
        doc.font("Helvetica-Bold");
        doc.text("S.No", tableLeft, y, { width: mWidths[0], align: "center" });
        cols.forEach((c, i) => {
          doc.text(fit(c.label, 8), tableLeft + mWidths[0] + i * mColW, y, { width: mColW, align: "right" });
        });
        y += rowH;
        doc.font("Helvetica");
        mRows.forEach((r, ri) => {
          doc.text(String(ri + 1), tableLeft, y, { width: mWidths[0], align: "center" });
          cols.forEach((col, ci) => {
            doc.text(Number(r.times?.[col.key] || 0).toFixed(2), tableLeft + mWidths[0] + ci * mColW, y, { width: mColW, align: "right" });
          });
          y += rowH;
        });
        doc.font("Helvetica-Bold").text("Cost/Hr", tableLeft, y, { width: mWidths[0] });
        cols.forEach((col, ci) => {
          doc.text(Number(rates[col.key] || 0).toFixed(2), tableLeft + mWidths[0] + ci * mColW, y, { width: mColW, align: "right" });
        });
        y += rowH;
        doc.text("Total Cost", tableLeft, y);
        cols.forEach((col, ci) => {
          const sum = mRows.reduce((s, rr) => s + Number(rr.costs?.[col.key] || 0), 0);
          doc.text(money(sum), tableLeft + mWidths[0] + ci * mColW, y, { width: mColW, align: "right" });
        });
        y += rowH;
        doc.text(`Total Conversion Cost (B): ${money(totals.totalConversionCostB)}`, tableLeft, y + 4, { continued: false });
        doc.y = y + rowH + 12;
      }
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 4 – STANDARD ELEMENTS", { continued: false });
      doc.fontSize(fs).font("Helvetica");
      (computed.standardElements || []).forEach((r, i) => {
        doc.text(`${i + 1}. ${r.elementDescription || ""}  Qty: ${r.qty}  UOM: ${r.uom}  Rate: ${r.ratePerNo}  Cost: ${money(r.cost)}`, { continued: false });
      });
      doc.text(`Total Standard Element Cost: ${money(totals.totalStandardElementCost)}`, { continued: false });
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 5 – OTHER COST DETAILS (C)", { continued: false });
      doc.fontSize(fs).font("Helvetica");
      (computed.otherCosts || []).forEach((r) => {
        doc.text(`${r.category || ""}  Time: ${r.timeHours}  Cost/Hr: ${r.costPerHour}  Cost: ${money(r.cost)}`, { continued: false });
      });
      doc.text(`Total (Other Cost section): ${money(totals.totalOtherCostDetails ?? 0)}`, { continued: false });
      doc.font("Helvetica-Bold").text(`Total (C) – Std Elements + Other Cost: ${money(totals.totalOtherCostC)}`, { continued: false });
      doc.font("Helvetica");
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 6 – RECOVERY COST (D)", { continued: false });
      doc.fontSize(fs).font("Helvetica");
      doc.text(`Recovery of RM Cost: ${money(totals.recoveryRmCost)}`, { continued: false });
      doc.text(`Recovery of Other Items: ${money(totals.recoveryOtherItems)}`, { continued: false });
      doc.font("Helvetica-Bold").text(`Total Recovery Cost (D): ${money(totals.totalRecoveryCostD)}`, { continued: false });
      doc.moveDown(0.5);

      doc.fontSize(fs + 1).font("Helvetica-Bold").text("SECTION 7 – FINAL COST SUMMARY", { continued: false });
      doc.fontSize(fs).font("Helvetica");
      doc.text(`Sub Total Cost (A+B+C-D): ${money(totals.subTotalCost)}`, { continued: false });
      doc.text(`Transportation & Followup: ${money(totals.transportationFollowup)}`, { continued: false });
      doc.text(`Rejection: ${money(totals.rejection)}`, { continued: false });
      doc.font("Helvetica-Bold").text(`Final Tool Cost: ${money(totals.finalToolCost)}`, { continued: false });
      });
      doc.addPage({ size: "A4", layout: "landscape", margin: 16 });
    }

    if (!skipSummary) {
      doc.fontSize(12).font("Helvetica-Bold").text("Consolidated Summary", { continued: false });
      doc.fontSize(9).font("Helvetica").text(`Part: ${part.partName || "Part"}`, { continued: false });
      doc.moveDown(0.5);
      let sumY = doc.y;
      doc.fontSize(fs).font("Helvetica-Bold").text("Tool Type", tableLeft, sumY, { continued: false });
      doc.text("Tool Cost", doc.page.width - doc.page.margins.right - 80, sumY, { width: 80, align: "right" });
      sumY += rowH;
      doc.font("Helvetica");
      tools.forEach((t) => {
        const cost = t.computed?.totals?.finalToolCost ?? t.totals?.finalToolCost ?? 0;
        doc.text(t.toolType || t.toolName || "", tableLeft, sumY, { continued: false });
        doc.text(money(cost), doc.page.width - doc.page.margins.right - 80, sumY, { width: 80, align: "right" });
        sumY += rowH;
      });
      const totalInvestment = tools.reduce((s, t) => s + Number(t.computed?.totals?.finalToolCost ?? t.totals?.finalToolCost ?? 0), 0);
      const costPerPart = totalInvestment / Number(part.annualVolume || 1);
      sumY += 8;
      doc.font("Helvetica-Bold").text(`Total Tooling Investment: ${money(totalInvestment)}`, tableLeft, sumY, { continued: false });
      doc.text(`Cost Per Part: ${money(costPerPart)}`, tableLeft, sumY + rowH, { continued: false });
    }

    doc.end();
  });
}

module.exports = { buildPartPdfBuffer };
