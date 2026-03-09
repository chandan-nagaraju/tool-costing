import pdfMake from "pdfmake/build/pdfmake";
import * as pdfFontsModule from "pdfmake/build/vfs_fonts";

const pdfFonts = pdfFontsModule?.default ?? pdfFontsModule;
const vfs = pdfFonts?.pdfMake?.vfs ?? pdfFonts?.vfs;
if (vfs && typeof pdfMake !== "undefined") {
  pdfMake.vfs = vfs;
}

const MACH_COL_LABELS = {
  roughMachining: "Rough Machining",
  surfaceGrinding: "Surface Grinding",
  coordinateDrilling: "Coordinate Drilling",
  benchWork: "Bench Work",
  heatTreatment: "Heat Treatment",
  heatTreatment2: "Heat Treatment (2)",
  sg2: "SG2",
  cg: "CG",
  cuttingCharge: "Cutting Charge",
  edm: "EDM",
  wedm: "WEDM",
  lathe: "Lathe",
  cncMilling: "CNC Milling",
  surfaceFinish: "Surface Finish",
  jigBoring: "Jig Boring",
};

function money(v) {
  return `₹ ${Number(v || 0).toFixed(2)}`;
}

const BASE_FONT = 7;
const SMALL_FONT = 6;

function cell(text, opts = {}) {
  return {
    text: text == null ? "" : String(text),
    fontSize: opts.fontSize ?? BASE_FONT,
    margin: opts.margin ?? [1, 1, 1, 1],
    bold: opts.bold ?? false,
    alignment: opts.alignment ?? "left",
    noWrap: false,
  };
}

function sectionTitle(t) {
  return {
    text: t,
    fontSize: BASE_FONT + 1,
    bold: true,
    margin: [0, 4, 0, 2],
  };
}

function headerBlock(header = {}) {
  const rows = [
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

  return {
    table: {
      widths: ["35%", "65%"],
      body: rows.map(([a, b]) => [cell(a, { bold: true, fontSize: BASE_FONT }), cell(b, { fontSize: BASE_FONT })]),
    },
    layout: "lightHorizontalLines",
  };
}

function rawMaterialTable(rawRows = [], totals = {}) {
  const head = [
    "S.No",
    "Item Description",
    "Material Grade",
    "Dia (mm)",
    "Length (mm)",
    "Breadth (mm)",
    "Thick (mm)",
    "No. of",
    "Wt. (Kgs) +5%",
    "Rate/kg",
    "Material Cost",
  ];

  const body = [
    head.map((h) => cell(h, { bold: true, alignment: "center", fontSize: BASE_FONT })),
    ...rawRows.map((r, i) => [
      cell(i + 1, { alignment: "center", fontSize: BASE_FONT }),
      cell(r.itemDescription || "", { fontSize: BASE_FONT }),
      cell(r.materialGrade || "", { alignment: "center", fontSize: BASE_FONT }),
      cell(r.diaMm ?? "", { alignment: "right", fontSize: BASE_FONT }),
      cell(r.lengthMm ?? "", { alignment: "right", fontSize: BASE_FONT }),
      cell(r.breadthMm ?? "", { alignment: "right", fontSize: BASE_FONT }),
      cell(r.thickMm ?? "", { alignment: "right", fontSize: BASE_FONT }),
      cell(r.qty ?? "", { alignment: "right", fontSize: BASE_FONT }),
      cell(Number(r.weightKgWithExtra || 0).toFixed(2), { alignment: "right", fontSize: BASE_FONT }),
      cell(Number(r.ratePerKg || 0).toFixed(2), { alignment: "right", fontSize: BASE_FONT }),
      cell(money(r.materialCost), { alignment: "right", fontSize: BASE_FONT }),
    ]),
    [
      { colSpan: 10, ...cell("Total RM Cost (A)", { bold: true, alignment: "right", fontSize: BASE_FONT }) },
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      {},
      cell(money(totals.totalRmCostA), { bold: true, alignment: "right", fontSize: BASE_FONT }),
    ],
  ];

  return {
    table: {
      headerRows: 1,
      widths: [18, "*", 45, 35, 45, 50, 40, 30, 55, 40, 60],
      body,
    },
    layout: "lightHorizontalLines",
  };
}

function conversionCostTable(mach, rates = {}, totals = {}) {
  const cols = (mach?.columns || []).map((c) =>
    typeof c === "string" ? { key: c, label: MACH_COL_LABELS[c] || c } : { key: c.key, label: c.label || MACH_COL_LABELS[c.key] || c.key }
  );
  const rows = mach?.rows || [];
  const numCols = cols.length;
  const totalCols = 1 + numCols; // S.No + machining columns
  // A4 landscape usable ~802pt; reserve space so all columns fit (small font)
  const colWidth = Math.max(36, Math.floor(760 / totalCols));
  const widths = [colWidth - 4, ...new Array(numCols).fill(colWidth)];

  const head = ["S.No", ...cols.map((c) => c.label)];
  const body = [
    head.map((h) => cell(h, { bold: true, alignment: "center", fontSize: SMALL_FONT })),
    ...rows.map((r) => [
      cell(r.sNo, { alignment: "center", fontSize: SMALL_FONT }),
      ...cols.map((c) =>
        cell(Number(r.times?.[c.key] || 0).toFixed(2), { alignment: "right", fontSize: SMALL_FONT })
      ),
    ]),
    [
      cell("Cost / Hr", { bold: true, fontSize: SMALL_FONT }),
      ...cols.map((c) =>
        cell(Number(rates[c.key] || 0).toFixed(2), {
          alignment: "right",
          bold: true,
          fontSize: SMALL_FONT,
        })
      ),
    ],
    [
      cell("Total Hrs", { bold: true, fontSize: SMALL_FONT }),
      ...cols.map((c) => {
        const sum = rows.reduce((s, rr) => s + Number(rr.times?.[c.key] || 0), 0);
        return cell(Number(sum).toFixed(2), { alignment: "right", bold: true, fontSize: SMALL_FONT });
      }),
    ],
    [
      cell("Total Cost", { bold: true, fontSize: SMALL_FONT }),
      ...cols.map((c) => {
        const sum = rows.reduce(
          (s, rr) => s + Number(rr.costs?.[c.key] || 0),
          0
        );
        return cell(money(sum), { alignment: "right", bold: true, fontSize: SMALL_FONT });
      }),
    ],
    [
      {
        colSpan: totalCols - 1,
        ...cell("Total Conversion Cost (B)", { bold: true, alignment: "right", fontSize: SMALL_FONT }),
      },
      cell(money(totals.totalConversionCostB), { alignment: "right", bold: true, fontSize: SMALL_FONT }),
    ],
  ];

  return {
    table: {
      headerRows: 1,
      widths,
      body,
    },
    layout: "lightHorizontalLines",
  };
}

function standardElementsTable(rows = [], totals = {}) {
  const head = ["S.No", "Element Description", "Qty", "UOM", "Rate / no", "Cost"];
  const body = [
    head.map((h) => cell(h, { bold: true, alignment: "center", fontSize: BASE_FONT })),
    ...rows.map((r, i) => [
      cell(i + 1, { alignment: "center", fontSize: BASE_FONT }),
      cell(r.elementDescription || "", { fontSize: BASE_FONT }),
      cell(r.qty ?? "", { alignment: "right", fontSize: BASE_FONT }),
      cell(r.uom || "", { alignment: "center", fontSize: BASE_FONT }),
      cell(Number(r.ratePerNo || 0).toFixed(2), { alignment: "right", fontSize: BASE_FONT }),
      cell(money(r.cost), { alignment: "right", fontSize: BASE_FONT }),
    ]),
    [
      { colSpan: 5, ...cell("Total Standard Element Cost", { bold: true, alignment: "right", fontSize: BASE_FONT }) },
      {},
      {},
      {},
      {},
      cell(money(totals.totalStandardElementCost), { bold: true, alignment: "right", fontSize: BASE_FONT }),
    ],
  ];
  return {
    table: { headerRows: 1, widths: [20, "*", 40, 35, 55, 60], body },
    layout: "lightHorizontalLines",
  };
}

function otherCostsTable(rows = [], totals = {}) {
  const head = ["Category", "Time (Hrs)", "Cost / Hr", "Cost"];
  const body = [
    head.map((h) => cell(h, { bold: true, alignment: "center", fontSize: BASE_FONT })),
    ...rows.map((r) => [
      cell(r.category || "", { fontSize: BASE_FONT }),
      cell(Number(r.timeHours || 0).toFixed(2), { alignment: "right", fontSize: BASE_FONT }),
      cell(Number(r.costPerHour || 0).toFixed(2), { alignment: "right", fontSize: BASE_FONT }),
      cell(money(r.cost), { alignment: "right", fontSize: BASE_FONT }),
    ]),
    [
      { colSpan: 3, ...cell("Total (Other Cost section)", { bold: true, alignment: "right", fontSize: BASE_FONT }) },
      {},
      {},
      cell(money(totals.totalOtherCostDetails ?? 0), { bold: true, alignment: "right", fontSize: BASE_FONT }),
    ],
    [
      { colSpan: 3, ...cell("Total (C) – Std Elements + Other Cost", { bold: true, alignment: "right", fontSize: BASE_FONT }) },
      {},
      {},
      cell(money(totals.totalOtherCostC), { bold: true, alignment: "right", fontSize: BASE_FONT }),
    ],
  ];
  return {
    table: { headerRows: 1, widths: ["*", 55, 55, 70], body },
    layout: "lightHorizontalLines",
  };
}

function recoveryTable(totals = {}) {
  const body = [
    [cell("Recovery of RM Cost", { bold: true, fontSize: BASE_FONT }), cell(money(totals.recoveryRmCost), { alignment: "right", fontSize: BASE_FONT })],
    [cell("Recovery of Other Items", { bold: true, fontSize: BASE_FONT }), cell(money(totals.recoveryOtherItems), { alignment: "right", fontSize: BASE_FONT })],
    [cell("Total Recovery Cost (D)", { bold: true, fontSize: BASE_FONT }), cell(money(totals.totalRecoveryCostD), { alignment: "right", bold: true, fontSize: BASE_FONT })],
  ];
  return { table: { widths: ["*", 90], body }, layout: "lightHorizontalLines" };
}

function finalSummaryTable(totals = {}) {
  const body = [
    [cell("Sub Total Cost (A+B+C-D)", { bold: true, fontSize: BASE_FONT }), cell(money(totals.subTotalCost), { alignment: "right", fontSize: BASE_FONT })],
    [cell("Transportation & Followup", { bold: true, fontSize: BASE_FONT }), cell(money(totals.transportationFollowup), { alignment: "right", fontSize: BASE_FONT })],
    [cell("Rejection", { bold: true, fontSize: BASE_FONT }), cell(money(totals.rejection), { alignment: "right", fontSize: BASE_FONT })],
    [cell("Final Tool Cost", { bold: true, fontSize: BASE_FONT }), cell(money(totals.finalToolCost), { alignment: "right", bold: true, fontSize: BASE_FONT })],
  ];
  return { table: { widths: ["*", 110], body }, layout: "lightHorizontalLines" };
}

export async function buildPartPdf({ part, tools }) {
  if (typeof pdfMake === "undefined" || typeof pdfMake.createPdf !== "function") {
    throw new Error("PDF library not loaded. Refresh the page and try again.");
  }
  const content = [];

  tools.forEach((tool, idx) => {
    const computed = tool.computed || {};
    const totals = computed.totals || tool.totals || {};

    content.push({ text: `Tool Sheet: ${tool.toolName}`, fontSize: 11, bold: true });
    content.push({ text: `Tool Type: ${tool.toolType || ""}`, fontSize: 9, margin: [0, 0, 0, 4] });
    content.push(sectionTitle("SECTION 1 – HEADER BLOCK"));
    content.push(headerBlock(tool.header || {}));

    content.push(sectionTitle("SECTION 2 – RAW MATERIAL TABLE (A)"));
    content.push(rawMaterialTable(computed.rawMaterialRows || [], totals));

    content.push(sectionTitle("SECTION 3 – CONVERSION COST DETAILS (Time in Hours) (B)"));
    content.push(
      conversionCostTable(
        computed.machining
          ? {
              ...computed.machining,
              columns: (computed.machining.columns || []).map((k) => ({
                key: k,
                label: MACH_COL_LABELS[k] || k,
              })),
            }
          : { columns: [], rows: [] },
        computed.rates || tool.rates || {},
        totals
      )
    );

    content.push(sectionTitle("SECTION 4 – STANDARD ELEMENTS"));
    content.push(standardElementsTable(computed.standardElements || [], totals));

    content.push(sectionTitle("SECTION 5 – OTHER COST DETAILS (C)"));
    content.push(otherCostsTable(computed.otherCosts || [], totals));

    content.push(sectionTitle("SECTION 6 – RECOVERY COST (D)"));
    content.push(recoveryTable(totals));

    content.push(sectionTitle("SECTION 7 – FINAL COST SUMMARY"));
    content.push(finalSummaryTable(totals));

    if (idx !== tools.length - 1) content.push({ text: "", pageBreak: "after" });
  });

  // Consolidated summary page
  const summaryRows = [
    [cell("Tool Type", { bold: true }), cell("Tool Cost", { bold: true, alignment: "right" })],
    ...tools.map((t) => [
      cell(t.toolType || t.toolName || ""),
      cell(money(t.computed?.totals?.finalToolCost ?? t.totals?.finalToolCost ?? 0), { alignment: "right" }),
    ]),
  ];
  const totalInvestment = tools.reduce(
    (s, t) => s + Number(t.computed?.totals?.finalToolCost ?? t.totals?.finalToolCost ?? 0),
    0
  );
  const costPerPart = totalInvestment / Number(part.annualVolume || 1);

  content.push({ text: "", pageBreak: "after" });
  content.push({ text: "Consolidated Summary", fontSize: 12, bold: true });
  content.push({ text: `Part: ${part.partName}`, fontSize: 9, margin: [0, 0, 0, 6] });
  content.push({
    table: { widths: ["*", 120], body: summaryRows },
    layout: "lightHorizontalLines",
  });
  content.push({ text: `Total Tooling Investment: ${money(totalInvestment)}`, margin: [0, 8, 0, 2], bold: true });
  content.push({ text: `Cost Per Part: ${money(costPerPart)}`, bold: true });

  const docDef = {
    pageSize: "A4",
    pageOrientation: "landscape",
    pageMargins: [16, 16, 16, 16],
    defaultStyle: {
      fontSize: BASE_FONT,
      alignment: "left",
    },
    content,
  };

  const filename = `Quotation_${String(part.partName || "Part").replace(/\s+/g, "_")}.pdf`;

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("PDF generation timed out (allow pop-ups for this site if the download did not start)")), 60000);
    const done = (err) => {
      clearTimeout(timeout);
      if (err) reject(err);
      else resolve();
    };
    try {
      const pdfDoc = pdfMake.createPdf(docDef);

      const triggerDownloadWithBlob = (blob) => {
        try {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          }, 200);
          done();
        } catch (e) {
          done(e);
        }
      };

      const triggerDownloadWithDataUrl = (dataUrl) => {
        try {
          const a = document.createElement("a");
          a.href = dataUrl;
          a.download = filename;
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          setTimeout(() => document.body.removeChild(a), 200);
          done();
        } catch (e) {
          done(e);
        }
      };

      // Prefer getBlob: wait for PDF to be built, then trigger download (most reliable)
      if (typeof pdfDoc.getBlob === "function") {
        pdfDoc.getBlob((blob) => {
          if (blob) triggerDownloadWithBlob(blob);
          else done(new Error("PDF build failed"));
        });
        return;
      }
      // Fallback: getDataUrl (works when blob URLs are blocked)
      if (typeof pdfDoc.getDataUrl === "function") {
        pdfDoc.getDataUrl((dataUrl) => {
          if (dataUrl) triggerDownloadWithDataUrl(dataUrl);
          else done(new Error("PDF build failed"));
        });
        return;
      }
      // Fallback: use pdfmake's download() if getBlob/getDataUrl not available
      if (typeof pdfDoc.download === "function") {
        pdfDoc.download(filename);
        setTimeout(() => done(), 800);
        return;
      }
      done(new Error("PDF download not supported"));
    } catch (e) {
      done(e);
    }
  });
}

