/**
 * Renders a single tool sheet as static HTML for capture by html2canvas.
 * Structure matches the reference: Section 1 header block with lines, tables for 2–5, then 6–7.
 */
const MACH_COLS = [
  { key: "roughMachining", label: "Rough Machining" },
  { key: "surfaceGrinding", label: "Surface Grinding" },
  { key: "coordinateDrilling", label: "Coordinate Drilling" },
  { key: "benchWork", label: "Bench Work" },
  { key: "heatTreatment", label: "Heat Treatment" },
  { key: "heatTreatment2", label: "Heat Treatment (2)" },
  { key: "sg2", label: "SG2" },
  { key: "cg", label: "CG" },
  { key: "cuttingCharge", label: "Cutting Charge" },
  { key: "edm", label: "EDM" },
  { key: "wedm", label: "WEDM" },
  { key: "lathe", label: "Lathe" },
  { key: "cncMilling", label: "CNC Milling" },
  { key: "surfaceFinish", label: "Surface Finish" },
  { key: "jigBoring", label: "Jig Boring" },
];

const headerFields = [
  ["Part Name", "__partName__"],
  ["Part Description", "partDescription"],
  ["Tool Type", "toolType"],
  ["Tool Size (Length*Breadth*Height)", "toolSize"],
  ["Press Type / Tonnage", "pressTypeTonnage"],
  ["Tool Life", "toolLife"],
  ["Sheet Thickness", "sheetThickness"],
  ["Unit", "unit"],
  ["SS Buyer", "ssBuyer"],
  ["Development Referred By", "developmentReferredBy"],
  ["Quote By", "quoteBy"],
  ["Supplier", "supplier"],
];

function n(v) {
  return Number(v);
}
function fmt(v) {
  return Number.isFinite(n(v)) ? n(v).toFixed(2) : "0.00";
}
function money(v) {
  return `Rs ${fmt(v)}`;
}

const style = {
  wrap: {
    width: "1200px",
    minHeight: "848px",
    padding: "20px",
    fontSize: "12px",
    fontFamily: "Arial, sans-serif",
    background: "#fff",
    color: "#000",
    boxSizing: "border-box",
    lineHeight: "1.35",
  },
  title: { fontSize: "18px", fontWeight: "bold", marginBottom: "6px", color: "#000" },
  subtitle: { fontSize: "13px", marginBottom: "14px", color: "#000" },
  section: { marginBottom: "14px", fontSize: "12px" },
  sectionTitle: {
    fontSize: "13px",
    fontWeight: "bold",
    marginBottom: "8px",
    borderBottom: "2px solid #000",
    paddingBottom: "5px",
    color: "#000",
  },
  headerTable: { width: "100%", borderCollapse: "collapse" },
  headerRow: { borderBottom: "1px solid #000" },
  headerLabel: { padding: "6px 10px 6px 0", fontWeight: "bold", verticalAlign: "middle", width: "220px", color: "#000", borderBottom: "1px solid #000" },
  headerValue: { padding: "6px 0", borderBottom: "1px solid #000", color: "#000", verticalAlign: "middle" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "11px" },
  th: { border: "1px solid #000", padding: "6px 8px", textAlign: "left", verticalAlign: "middle", fontWeight: "bold", background: "#e8e8e8", color: "#000" },
  td: { border: "1px solid #000", padding: "5px 8px", color: "#000", textAlign: "left", verticalAlign: "middle" },
  right: { textAlign: "right", verticalAlign: "middle" },
  bold: { fontWeight: "bold" },
  totalRow: { fontWeight: "bold", borderTop: "2px solid #000", background: "#f0f0f0" },
};

export default function ToolSheetPdfCapture({ tool, page = 1, part }) {
  if (!tool) return <div style={style.wrap}>No tool data</div>;
  const header = tool.header || {};
  const headerDisplay = (label, key) => {
    if (key === "__partName__") return part?.partName ?? "";
    return header[key] ?? "";
  };
  const computed = tool.computed || {};
  const totals = computed.totals || tool.totals || {};
  const rmRows = computed.rawMaterialRows || [];
  const mach = computed.machining || {};
  const machCols = mach.columns || MACH_COLS.map((c) => c.key);
  const machRows = mach.rows || [];
  const rates = tool.rates || {};
  const stdEl = computed.standardElements || [];
  const otherCosts = computed.otherCosts || [];

  const titleBlock = (
    <>
      <div style={style.title}>Tool Sheet: {tool.toolName}</div>
      <div style={style.subtitle}>Tool Type: {tool.toolType || ""}</div>
    </>
  );

  if (page === 1) {
    return (
      <div style={style.wrap} className="tool-sheet-pdf-capture">
        {titleBlock}
        <div style={style.section}>
          <div style={style.sectionTitle}>SECTION 1 – HEADER BLOCK</div>
          <table style={style.headerTable}>
            <tbody>
              {headerFields.map(([label, key]) => (
                <tr key={key} style={style.headerRow}>
                  <td style={style.headerLabel}>{label}</td>
                  <td style={style.headerValue}>{headerDisplay(label, key)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={style.section}>
          <div style={style.sectionTitle}>SECTION 2 – RAW MATERIAL TABLE (A)</div>
          <table style={style.table}>
            <thead>
              <tr>
                <th style={style.th}>S.No</th>
                <th style={style.th}>Item Description</th>
                <th style={style.th}>Material Grade</th>
                <th style={style.th}>Dia (mm)</th>
                <th style={style.th}>Length (mm)</th>
                <th style={style.th}>Breadth (mm)</th>
                <th style={style.th}>Thick (mm)</th>
                <th style={style.th}>No. of</th>
                <th style={{ ...style.th, ...style.right }}>Wt. (Kgs) +5%</th>
                <th style={{ ...style.th, ...style.right }}>Rate/kg</th>
                <th style={{ ...style.th, ...style.right }}>Material Cost</th>
              </tr>
            </thead>
            <tbody>
              {rmRows.map((r, i) => (
                <tr key={i}>
                  <td style={style.td}>{i + 1}</td>
                  <td style={style.td}>{r.itemDescription || ""}</td>
                  <td style={style.td}>{r.materialGrade || ""}</td>
                  <td style={{ ...style.td, ...style.right }}>{r.diaMm ?? ""}</td>
                  <td style={{ ...style.td, ...style.right }}>{r.lengthMm ?? ""}</td>
                  <td style={{ ...style.td, ...style.right }}>{r.breadthMm ?? ""}</td>
                  <td style={{ ...style.td, ...style.right }}>{r.thickMm ?? ""}</td>
                  <td style={{ ...style.td, ...style.right }}>{r.qty ?? ""}</td>
                  <td style={{ ...style.td, ...style.right }}>{fmt(r.weightKgWithExtra)}</td>
                  <td style={{ ...style.td, ...style.right }}>{fmt(r.ratePerKg)}</td>
                  <td style={{ ...style.td, ...style.right }}>{money(r.materialCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table style={style.table}>
            <tbody>
              <tr style={style.totalRow}>
                <td colSpan={10} style={style.td}>Total RM Cost (A)</td>
                <td style={{ ...style.td, ...style.right }}>{money(totals.totalRmCostA)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (page === 2) {
    return (
      <div style={style.wrap} className="tool-sheet-pdf-capture">
        {titleBlock}
        <div style={style.section}>
          <div style={style.sectionTitle}>SECTION 3 – CONVERSION COST DETAILS (Time in Hours) (B)</div>
        <table style={style.table}>
          <thead>
            <tr>
              <th style={style.th}>S.No</th>
              {machCols.map((k) => {
                const c = MACH_COLS.find((x) => x.key === k) || { label: k };
                return <th key={k} style={{ ...style.th, ...style.right }}>{c.label}</th>;
              })}
            </tr>
          </thead>
          <tbody>
            {machRows.map((r, i) => (
              <tr key={i}>
                <td style={style.td}>{i + 1}</td>
                {machCols.map((col) => (
                  <td key={col} style={{ ...style.td, ...style.right }}>
                    {Number(r.times?.[col] ?? 0).toFixed(2)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td style={{ ...style.td, ...style.bold }}>Cost / Hr</td>
              {machCols.map((col) => (
                <td key={col} style={{ ...style.td, ...style.right, ...style.bold }}>
                  {fmt(rates[col])}
                </td>
              ))}
            </tr>
            <tr style={style.totalRow}>
              <td colSpan={machCols.length} style={style.td}>Total Conversion Cost (B)</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.totalConversionCostB)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={style.section}>
        <div style={style.sectionTitle}>SECTION 4 – STANDARD ELEMENTS</div>
        <table style={style.table}>
          <thead>
            <tr>
              <th style={style.th}>S.No</th>
              <th style={style.th}>Element Description</th>
              <th style={{ ...style.th, ...style.right }}>Qty</th>
              <th style={style.th}>UOM</th>
              <th style={{ ...style.th, ...style.right }}>Rate / no</th>
              <th style={{ ...style.th, ...style.right }}>Cost</th>
            </tr>
          </thead>
          <tbody>
            {stdEl.length ? stdEl.map((r, i) => (
              <tr key={i}>
                <td style={style.td}>{i + 1}</td>
                <td style={style.td}>{r.elementDescription || ""}</td>
                <td style={{ ...style.td, ...style.right }}>{r.qty}</td>
                <td style={style.td}>{r.uom}</td>
                <td style={{ ...style.td, ...style.right }}>{fmt(r.ratePerNo)}</td>
                <td style={{ ...style.td, ...style.right }}>{money(r.cost)}</td>
              </tr>
            )) : (
              <tr><td colSpan={6} style={style.td}>—</td></tr>
            )}
          </tbody>
        </table>
        <table style={style.table}>
          <tbody>
            <tr style={style.totalRow}>
              <td colSpan={5} style={style.td}>Total Standard Element Cost</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.totalStandardElementCost)}</td>
            </tr>
          </tbody>
        </table>
        </div>
      </div>
    );
  }

  return (
    <div style={style.wrap} className="tool-sheet-pdf-capture">
      {titleBlock}
      <div style={style.section}>
        <div style={style.sectionTitle}>SECTION 5 – OTHER COST DETAILS (C)</div>
        <table style={style.table}>
          <thead>
            <tr>
              <th style={style.th}>Category</th>
              <th style={{ ...style.th, ...style.right }}>Time (Hrs)</th>
              <th style={{ ...style.th, ...style.right }}>Cost / Hr</th>
              <th style={{ ...style.th, ...style.right }}>Cost</th>
            </tr>
          </thead>
          <tbody>
            {otherCosts.length ? otherCosts.map((r, i) => (
              <tr key={i}>
                <td style={style.td}>{r.category || ""}</td>
                <td style={{ ...style.td, ...style.right }}>{fmt(r.timeHours)}</td>
                <td style={{ ...style.td, ...style.right }}>{fmt(r.costPerHour)}</td>
                <td style={{ ...style.td, ...style.right }}>{money(r.cost)}</td>
              </tr>
            )) : (
              <tr><td colSpan={4} style={style.td}>—</td></tr>
            )}
          </tbody>
        </table>
        <table style={style.table}>
          <tbody>
            <tr style={style.totalRow}>
              <td colSpan={3} style={style.td}>Total (Other Cost section)</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.totalOtherCostDetails ?? 0)}</td>
            </tr>
            <tr style={style.totalRow}>
              <td colSpan={3} style={style.td}>Total (C) – Std Elements + Other Cost</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.totalOtherCostC)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={style.section}>
        <div style={style.sectionTitle}>SECTION 6 – RECOVERY COST (D)</div>
        <table style={style.table}>
          <tbody>
            <tr>
              <td style={style.td}>Recovery of RM Cost</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.recoveryRmCost)}</td>
            </tr>
            <tr>
              <td style={style.td}>Recovery of Other Items</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.recoveryOtherItems)}</td>
            </tr>
            <tr style={style.totalRow}>
              <td style={style.td}>Total Recovery Cost (D)</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.totalRecoveryCostD)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={style.section}>
        <div style={style.sectionTitle}>SECTION 7 – FINAL COST SUMMARY</div>
        <table style={style.table}>
          <tbody>
            <tr>
              <td style={style.td}>Sub Total Cost (A+B+C-D)</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.subTotalCost)}</td>
            </tr>
            <tr>
              <td style={style.td}>Transportation & Followup</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.transportationFollowup)}</td>
            </tr>
            <tr>
              <td style={style.td}>Rejection</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.rejection)}</td>
            </tr>
            <tr style={style.totalRow}>
              <td style={style.td}>Final Tool Cost</td>
              <td style={{ ...style.td, ...style.right }}>{money(totals.finalToolCost)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
